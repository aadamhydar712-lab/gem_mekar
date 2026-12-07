const path = require('path');
const http = require('http');
const express = require('express');
const { WebSocketServer, WebSocket } = require('ws');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/race' });
const players = new Map();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (_req, res) => res.json({ ok: true, players: players.size }));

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
