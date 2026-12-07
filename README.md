# Skyline Sprint

A small, browser-based 3D arcade racing game built with Three.js (no editor/engine workflow). It has a procedural oval circuit and cars, keyboard controls, a three-lap race, and a lightweight WebSocket lobby for seeing other connected racers.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
npm start
```

Open <http://localhost:3000>. Open the page in another browser window/device on the same hosted server to see multiplayer. For internet play, deploy the Node server on a host that supports persistent WebSockets and share its URL. The current lobby is a prototype relay, not a production matchmaking or authoritative race service.

## Playtest

- Click **Start your engine**.
- Drive with **WASD** or **arrow keys**; **Space** brakes; **R** resets.
- Complete three laps and use the finish screen to choose a feedback direction.
- Send playtest feedback in chat: what felt fun, what felt frustrating, and what one change should come next? I’ll make that the next iteration. Say **“publish ready”** when you want to stop iterating and prepare a release build.

## AI-generated model assets

The game currently uses generated-in-code low-poly car and scenery meshes so it is runnable immediately. No model-generation API credentials or endpoint were included yet, so external AI model generation is not wired up. Once provided, add credentials as server-side environment variables (never commit secrets) and we can connect an asset-generation step that exports optimized GLB models and plugs them into the car/scenery loader.

Three.js is loaded from jsDelivr; use an internet connection on first load. This is an early playtest build, not a store-ready release.
