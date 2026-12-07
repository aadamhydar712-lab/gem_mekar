import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
import { GLTFLoader } from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js';

const canvas = document.querySelector('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9d8e9');
scene.fog = new THREE.Fog('#a9d8e9', 140, 370);
const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 650);
scene.add(new THREE.HemisphereLight('#d8efff', '#3c533e', 2.2));
const sun = new THREE.DirectionalLight('#fff1cc', 3.2);
sun.position.set(-45, 95, 35); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(sun);

const mat = (color, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
const grassMat = mat('#65965b');
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), grassMat);
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.3; ground.receiveShadow = true; scene.add(ground);

// A procedural, bank-free oval circuit. Swap these simple meshes for generated models when the asset API is supplied.
const TRACK_X = 65, TRACK_Z = 40, TRACK_HALF = 9, SEGMENTS = 240;
const centerline = (t) => new THREE.Vector3(TRACK_X * Math.cos(t), 0, TRACK_Z * Math.sin(t));
const trackVertices = [], trackIndices = [], curbVertices = [], curbIndices = [];
for (let i = 0; i <= SEGMENTS; i++) {
  const t = i / SEGMENTS * Math.PI * 2;
  const p = centerline(t);
  const tangent = new THREE.Vector3(-TRACK_X * Math.sin(t), 0, TRACK_Z * Math.cos(t)).normalize();
  const normal = new THREE.Vector3(tangent.z, 0, -tangent.x);
  for (const side of [-1, 1]) {
    const edge = p.clone().addScaledVector(normal, side * TRACK_HALF);
    trackVertices.push(edge.x, 0, edge.z);
    const curb = p.clone().addScaledVector(normal, side * (TRACK_HALF + 1.1));
    curbVertices.push(curb.x, 0.05, curb.z);
  }
  if (i < SEGMENTS) {
    const a = i * 2;
    trackIndices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    curbIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
}
function ribbon(vertices, indices, material, yOffset = 0) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material); mesh.position.y = yOffset; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
ribbon(trackVertices, trackIndices, mat('#343a42', 0.96));
ribbon(curbVertices, curbIndices, mat('#f3f0e5'), 0.01);

// Dashed center stripe and simple barriers mark the generated track edges.
const stripeMat = mat('#e9e5d7');
for (let i = 0; i < SEGMENTS; i += 5) {
  const a = centerline(i / SEGMENTS * Math.PI * 2);
  const b = centerline(Math.min(i + 2, SEGMENTS) / SEGMENTS * Math.PI * 2);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, a.distanceTo(b)), stripeMat);
  stripe.position.set((a.x + b.x) / 2, 0.035, (a.z + b.z) / 2);
  stripe.rotation.y = -Math.atan2(b.x - a.x, b.z - a.z); scene.add(stripe);
}
const barrierMat = mat('#f4f3ec');
for (let i = 0; i < SEGMENTS; i += 3) {
  const t = i / SEGMENTS * Math.PI * 2;
  const p = centerline(t);
  const tangent = new THREE.Vector3(-TRACK_X * Math.sin(t), 0, TRACK_Z * Math.cos(t)).normalize();
  const normal = new THREE.Vector3(tangent.z, 0, -tangent.x);
  for (const side of [-1, 1]) {
    const q = p.clone().addScaledVector(normal, side * (TRACK_HALF + 1.7));
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 0.5), barrierMat);
    post.position.set(q.x, 0.4, q.z); post.rotation.y = -Math.atan2(tangent.x, tangent.z); post.castShadow = true; scene.add(post);
  }
}

// Procedural scenery: trees, light poles, and distant pastel blocks.
const trunkMat = mat('#70503a'), leafMat = mat('#315f49');
for (let i = 0; i < 80; i++) {
  const angle = i * 2.399;
  const radius = 92 + (i % 7) * 7;
  const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius * 0.7;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 3.3, 6), trunkMat);
  trunk.position.set(x, 1.35, z); trunk.castShadow = true; scene.add(trunk);
  const leaves = new THREE.Mesh(new THREE.ConeGeometry(2.4 + (i % 3) * 0.5, 6 + (i % 4), 7), leafMat);
  leaves.position.set(x, 5, z); leaves.castShadow = true; scene.add(leaves);
}

function makeCar(color = '#d3fc51') {
  const root = new THREE.Group();
  const fallback = new THREE.Group(); root.add(fallback);
  const paint = mat(color, 0.32), dark = mat('#17202a', 0.48), glass = new THREE.MeshStandardMaterial({ color: '#91d7e5', metalness: 0.35, roughness: 0.18 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.75, 4.2), paint); body.position.y = 0.72; body.castShadow = true; fallback.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.27, 1.0), paint); nose.position.set(0, 0.97, 1.55); fallback.add(nose);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 1.75), glass); cabin.position.set(0, 1.35, -0.15); cabin.castShadow = true; fallback.add(cabin);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.13, 0.38), dark); wing.position.set(0, 1.15, -1.9); fallback.add(wing);
  const wheels = [];
  for (const x of [-1.12, 1.12]) for (const z of [-1.25, 1.3]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.28, 12), dark);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(x, 0.42, z); wheel.castShadow = true; fallback.add(wheel); wheels.push(wheel);
  }
  fallback.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(root);
  return { root, wheels, fallback };
}
const car = makeCar();
const otherCars = new Map();
const state = { x: 65, z: -2.5, yaw: 0, speed: 0, lap: 0, prevAngle: Math.atan2(-2.5 / TRACK_Z, 65 / TRACK_X), started: false, finished: false, lastSend: 0 };
const keys = new Set();
const ui = {
  welcome: document.querySelector('#welcome'), finish: document.querySelector('#finish'), lap: document.querySelector('#lap'),
  speed: document.querySelector('#speed'), position: document.querySelector('#position'), connection: document.querySelector('#connection'),
  dot: document.querySelector('#connection-dot'), toast: document.querySelector('#toast'),
  assetPrompt: document.querySelector('#asset-prompt'), assetStatus: document.querySelector('#asset-status'), generateAsset: document.querySelector('#generate-asset')
};

function angleAt(x, z) { return Math.atan2(z / TRACK_Z, x / TRACK_X); }
function signedAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
function onTrack(x, z) {
  const k = Math.sqrt((x * x) / (TRACK_X * TRACK_X) + (z * z) / (TRACK_Z * TRACK_Z));
  if (!k) return false;
  const px = x / k, pz = z / k;
  return Math.hypot(x - px, z - pz) < TRACK_HALF - 0.8;
}
function setConnection(status, text) { ui.dot.className = status; ui.connection.textContent = text; }
function toast(text) { ui.toast.textContent = text; ui.toast.classList.remove('hidden'); setTimeout(() => ui.toast.classList.add('hidden'), 2600); }

async function generateCarModel() {
  const prompt = ui.assetPrompt.value.trim();
  if (prompt.length < 8) { ui.assetStatus.textContent = 'Please describe the car in at least 8 characters.'; return; }
  ui.generateAsset.disabled = true;
  ui.assetStatus.textContent = 'Starting secure Tripo generation…';
  try {
    const response = await fetch('/api/assets/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt }) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not start generation.');
    const started = Date.now();
    while (Date.now() - started < 5 * 60_000) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      ui.assetStatus.textContent = 'Generating your model… this can take a few minutes.';
      const poll = await fetch(`/api/assets/tasks/${encodeURIComponent(result.taskId)}`);
      const task = await poll.json();
      if (!poll.ok) throw new Error(task.error || 'Could not check generation status.');
      if (task.status === 'success' && task.modelUrl) {
        ui.assetStatus.textContent = 'Loading generated car…';
        await loadGeneratedCar(task.modelUrl);
        ui.assetStatus.textContent = 'Generated model ready! Start the race to test it.';
        return;
      }
      if (task.status === 'failed') throw new Error(task.error || 'Tripo could not generate that model.');
      const progress = Number.isFinite(task.progress) ? ` ${task.progress}%` : '';
      ui.assetStatus.textContent = `Generating your model…${progress}`;
    }
    throw new Error('Generation is taking longer than expected. Try again in a moment.');
  } catch (error) {
    ui.assetStatus.textContent = error.message;
  } finally {
    ui.generateAsset.disabled = false;
  }
}

function loadGeneratedCar(url) {
  return new Promise((resolve, reject) => {
    new GLTFLoader().load(url, (gltf) => {
      const model = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const largest = Math.max(size.x, size.y, size.z);
      if (!largest || !Number.isFinite(largest)) return reject(new Error('Generated model has invalid dimensions.'));
      model.scale.setScalar(4.2 / largest);
      const scaledBounds = new THREE.Box3().setFromObject(model);
      const center = scaledBounds.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= scaledBounds.min.y;
      model.traverse((object) => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; } });
      car.root.remove(car.fallback);
      car.root.add(model);
      resolve();
    }, undefined, (error) => reject(new Error(`Could not load generated GLB: ${error.message || 'invalid model file'}`)));
  });
}
ui.generateAsset.addEventListener('click', generateCarModel);

let socket;
function connect() {
  const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(`${scheme}//${location.host}/race`);
  socket.addEventListener('open', () => setConnection('online', 'ONLINE · lobby connected'));
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.type === 'welcome') {
      for (const p of message.players) if (p.id !== message.id) updateRemote(p);
      setConnection('online', `ONLINE · ${Math.max(1, message.players.length)} racer${message.players.length === 1 ? '' : 's'}`);
    } else if (message.type === 'join') {
      updateRemote(message.player); toast(`${message.player.name} joined the race`);
    } else if (message.type === 'state') updateRemote(message.player);
    else if (message.type === 'leave') { otherCars.get(message.id)?.root.removeFromParent(); otherCars.delete(message.id); }
    ui.position.textContent = `${1 + [...otherCars.values()].filter((p) => p.lap > state.lap).length} / ${otherCars.size + 1}`;
  });
  socket.addEventListener('close', () => { setConnection('offline', 'OFFLINE · solo practice'); setTimeout(connect, 3000); });
  socket.addEventListener('error', () => socket.close());
}
function updateRemote(p) {
  if (!otherCars.has(p.id)) {
    const remoteCar = makeCar(p.color || '#ff4f6d');
    otherCars.set(p.id, { ...remoteCar, lap: p.lap || 0, target: p });
  }
  const remote = otherCars.get(p.id); remote.target = p; remote.lap = p.lap || 0;
}
connect();

function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  keys.add(event.key.toLowerCase());
  if (event.key.toLowerCase() === 'r') resetRace();
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
document.querySelector('#start').addEventListener('click', () => { state.started = true; ui.welcome.classList.add('hidden'); });
document.querySelector('#race-again').addEventListener('click', resetRace);
for (const button of document.querySelectorAll('[data-feedback]')) button.addEventListener('click', () => {
  document.querySelectorAll('[data-feedback]').forEach((b) => b.classList.remove('selected'));
  button.classList.add('selected'); toast(`Feedback noted: ${button.dataset.feedback}`);
});
function resetRace() {
  state.x = 65; state.z = -2.5; state.yaw = 0; state.speed = 0; state.lap = 0; state.finished = false;
  state.prevAngle = angleAt(state.x, state.z); state.started = true;
  ui.lap.textContent = '1 / 3'; ui.finish.classList.add('hidden'); ui.welcome.classList.add('hidden');
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
  if (state.started && !state.finished) {
    const throttle = keys.has('w') || keys.has('arrowup');
    const reverse = keys.has('s') || keys.has('arrowdown');
    const steer = (keys.has('a') || keys.has('arrowleft') ? 1 : 0) - (keys.has('d') || keys.has('arrowright') ? 1 : 0);
    const braking = keys.has(' ');
    if (throttle) state.speed += 27 * dt;
    else if (reverse) state.speed -= 18 * dt;
    else state.speed *= Math.pow(0.985, dt * 60);
    if (braking) state.speed *= Math.pow(0.90, dt * 60);
    state.speed = THREE.MathUtils.clamp(state.speed, -12, 48);
    state.yaw += steer * Math.sign(state.speed || 1) * Math.min(Math.abs(state.speed) / 22, 1) * 1.9 * dt;
    const oldX = state.x, oldZ = state.z;
    state.x += Math.sin(state.yaw) * state.speed * dt;
    state.z += Math.cos(state.yaw) * state.speed * dt;
    if (!onTrack(state.x, state.z)) {
      state.speed *= 0.86;
      if (Math.abs(state.speed) < 3) { state.x = oldX; state.z = oldZ; state.speed = 0; }
    }
    const angle = angleAt(state.x, state.z);
    const delta = signedAngle(angle - state.prevAngle);
    if (Math.abs(delta) < 0.35 && state.speed > 2) state.lap += delta / (Math.PI * 2);
    state.prevAngle = angle;
    const completed = Math.floor(state.lap);
    ui.lap.textContent = `${Math.min(3, completed + 1)} / 3`;
    if (completed >= 3) {
      state.finished = true; ui.finish.classList.remove('hidden');
      document.querySelector('#finish-title').textContent = 'You brought it home!';
      document.querySelector('#finish-copy').textContent = `Race complete. Your time: ${formatTime(performance.now() - raceStart)}. What should we improve next?`;
    }
    ui.speed.textContent = Math.round(Math.abs(state.speed) * 3.6);
    if (socket?.readyState === WebSocket.OPEN && performance.now() - state.lastSend > 50) {
      socket.send(JSON.stringify({ type: 'state', x: state.x, z: state.z, yaw: state.yaw, speed: state.speed, lap: completed }));
      state.lastSend = performance.now();
    }
  }
  car.root.position.set(state.x, 0, state.z); car.root.rotation.y = state.yaw;
  for (const remote of otherCars.values()) {
    if (remote.target) {
      remote.root.position.lerp(new THREE.Vector3(remote.target.x, 0, remote.target.z), 0.25);
      remote.root.rotation.y = remote.target.yaw;
    }
  }
  const forward = new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw));
  const desired = new THREE.Vector3(state.x, 0, state.z).addScaledVector(forward, -13).add(new THREE.Vector3(0, 7.5, 0));
  camera.position.lerp(desired, 1 - Math.exp(-4 * dt));
  camera.lookAt(state.x + forward.x * 5, 1, state.z + forward.z * 5);
  renderer.render(scene, camera);
}
let raceStart = 0;
document.querySelector('#start').addEventListener('click', () => { raceStart = performance.now(); });
document.querySelector('#race-again').addEventListener('click', () => { raceStart = performance.now(); });
function formatTime(ms) { const seconds = ms / 1000; return `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(2).padStart(5, '0')}`; }

// Place the car in the camera before play begins.
car.root.position.set(state.x, 0, state.z);
camera.position.set(65, 8, -16); camera.lookAt(65, 0, 0);
animate();
