const path = require('path');
const fs = require('fs/promises');
const http = require('http');
const express = require('express');
const { WebSocketServer, WebSocket } = require('ws');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/race' });
const players = new Map();
const PORT = process.env.PORT || 3000;
const TRIPO_BASE = (process.env.TRIPO_API_BASE || 'https://openapi.tripo3d.ai/v3').replace(/\/$/, '');
const ASSET_DIR = path.join(__dirname, 'public', 'generated-assets');
const generationRequests = new Map();
const savedTasks = new Map();
const MAX_MODEL_BYTES = 50 * 1024 * 1024;

app.use(express.json({ limit: '16kb' }));
app.get('/health', (_req, res) => res.json({ ok: true, players: players.size, assetGenerationConfigured: Boolean(process.env.ASSET_API_KEY) }));

function tripoHeaders() {
  return { Authorization: `Bearer ${process.env.ASSET_API_KEY}`, 'Content-Type': 'application/json' };
}

async function tripoRequest(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(30_000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || (typeof data.code === 'number' && data.code !== 0)) {
    const message = data.message || data.error || `Tripo API returned HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data.data || data;
}

function allowedModelUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'tripo3d.ai' || url.hostname.endsWith('.tripo3d.ai')) ? url : null;
  } catch {
    return null;
  }
}

async function downloadGeneratedModel(modelUrl) {
  let url = allowedModelUrl(modelUrl);
  if (!url) throw new Error('Tripo returned a model download URL on an unsupported host.');
  let response;
  for (let redirects = 0; redirects < 4; redirects++) {
    response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(60_000) });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get('location');
    if (!location) throw new Error('Model download redirected without a destination.');
    url = allowedModelUrl(new URL(location, url).toString());
    if (!url) throw new Error('Model download redirected to an unsupported host.');
  }
  if (!response?.ok) throw new Error(`Could not download the generated model (HTTP ${response?.status || 'unknown'}).`);
  const size = Number(response.headers.get('content-length') || 0);
  if (size > MAX_MODEL_BYTES) throw new Error('Generated model exceeds the 50 MB limit.');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_MODEL_BYTES) throw new Error('Generated model exceeds the 50 MB limit.');
  if (bytes.length < 4 || bytes.toString('ascii', 0, 4) !== 'glTF') throw new Error('Tripo response was not a binary GLB model.');
  await fs.mkdir(ASSET_DIR, { recursive: true });
  const file = `${crypto.randomUUID()}.glb`;
  await fs.writeFile(path.join(ASSET_DIR, file), bytes, { flag: 'wx' });
  return `/generated-assets/${file}`;
}

app.post('/api/assets/generate', async (req, res) => {
  if (!process.env.ASSET_API_KEY) return res.status(503).json({ error: 'Asset generation is not configured. Set ASSET_API_KEY on the server.' });
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (prompt.length < 8 || prompt.length > 700) return res.status(400).json({ error: 'Describe the model in 8–700 characters.' });

  const now = Date.now();
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const last = generationRequests.get(ip) || 0;
  if (now - last < 60_000) return res.status(429).json({ error: 'Please wait a minute before starting another generation.' });
  generationRequests.set(ip, now);
  if (generationRequests.size > 2000) {
    for (const [key, time] of generationRequests) if (now - time > 60 * 60_000) generationRequests.delete(key);
  }

  try {
    const data = await tripoRequest(`${TRIPO_BASE}/generation/text-to-model`, {
      method: 'POST', headers: tripoHeaders(),
      body: JSON.stringify({ prompt, model: process.env.TRIPO_MODEL || 'v3.5-20261108', texture: true, pbr: true, texture_quality: 'detailed' })
    });
    if (typeof data.task_id !== 'string' || data.task_id.length > 200) throw new Error('Tripo did not return a valid task ID.');
    res.status(202).json({ taskId: data.task_id });
  } catch (error) {
    console.error('Tripo generation request failed:', error.message);
    res.status(error.status === 429 ? 429 : 502).json({ error: 'Could not start model generation. Check the server key, API quota, and Tripo model configuration.' });
  }
});

app.get('/api/assets/tasks/:taskId', async (req, res) => {
  if (!process.env.ASSET_API_KEY) return res.status(503).json({ error: 'Asset generation is not configured on the server.' });
  const taskId = req.params.taskId;
  if (!/^[\w-]{1,200}$/.test(taskId)) return res.status(400).json({ error: 'Invalid task ID.' });
  try {
    if (savedTasks.has(taskId)) return res.json({ status: 'success', modelUrl: savedTasks.get(taskId) });
    const data = await tripoRequest(`${TRIPO_BASE}/tasks/${encodeURIComponent(taskId)}`, { headers: tripoHeaders() });
    const status = String(data.status || 'running').toLowerCase();
    if (status === 'success') {
      const output = data.output || {};
      const remoteUrl = output.model_url || output.pbr_model || output.base_model || output.glb;
      if (typeof remoteUrl !== 'string') throw new Error('Generation finished, but Tripo did not include a GLB download URL.');
      const modelUrl = await downloadGeneratedModel(remoteUrl);
      savedTasks.set(taskId, modelUrl);
      return res.json({ status: 'success', modelUrl });
    }
    if (['failed', 'cancelled', 'canceled'].includes(status)) return res.json({ status: 'failed', error: data.message || 'Tripo could not generate this model.' });
    res.json({ status, progress: Number.isFinite(data.progress) ? data.progress : null });
  } catch (error) {
    console.error('Tripo task check failed:', error.message);
    res.status(502).json({ error: 'Could not check or download the generated model. Try again or review the server logs.' });
  }
});

app.use(express.static(path.join(__dirname, 'public')));

function broadcast(payload, except) {
  const message = JSON.stringify(payload);
  for (const [id, socket] of wss.clients.entries()) {
    if (socket !== except && socket.readyState === WebSocket.OPEN) socket.send(message);
  }
}

wss.on('connection', (socket) => {
  const id = crypto.randomUUID();
  const color = ['#ff4f6d', '#47d7ff', '#ffd447', '#ad7bff', '#5be39a'][players.size % 5];
  const player = { id, name: `Racer ${players.size + 1}`, color, x: 65, z: (players.size % 6) * 2 - 5, yaw: 0, speed: 0, lap: 0 };
  players.set(id, player);
  socket.send(JSON.stringify({ type: 'welcome', id, players: [...players.values()] }));
  broadcast({ type: 'join', player }, socket);

  socket.on('message', (raw) => {
    if (raw.length > 2048) return;
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return; }
    if (message.type !== 'state') return;
    const values = ['x', 'z', 'yaw', 'speed', 'lap'];
    if (!values.every((key) => Number.isFinite(message[key]))) return;
    const updated = {
      ...player,
      x: Math.max(-120, Math.min(120, message.x)),
      z: Math.max(-100, Math.min(100, message.z)),
      yaw: message.yaw % (Math.PI * 2),
      speed: Math.max(-20, Math.min(60, message.speed)),
      lap: Math.max(0, Math.min(99, Math.floor(message.lap)))
    };
    Object.assign(player, updated);
    broadcast({ type: 'state', player }, socket);
  });

  socket.on('close', () => {
    players.delete(id);
    broadcast({ type: 'leave', id });
  });
});

server.listen(PORT, () => console.log(`Skyline Sprint running at http://localhost:${PORT}`));
