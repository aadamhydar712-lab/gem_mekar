# Skyline Sprint

A small browser-based 3D arcade racing game built with Three.js (no editor/engine workflow). It has a procedural oval circuit, keyboard controls, a three-lap race, and a lightweight WebSocket lobby for connected racers. The car can be replaced at runtime with a Tripo-generated GLB model.

## Run locally

Requires Node.js 18 or newer.

```bash
npm install
ASSET_API_KEY=your_tripo_key npm start
```

On Windows PowerShell, use `$env:ASSET_API_KEY="your_tripo_key"; npm start`. Keep the key private: do not paste it into chat, commit it, put it in `public/`, or add it to a committed `.env` file. For deployment, configure `ASSET_API_KEY` in your host's private server-side environment variables. The browser never receives the key. Optional settings: `TRIPO_API_BASE` (defaults to `https://openapi.tripo3d.ai/v3`) and `TRIPO_MODEL` (defaults to `v3.5-20261108`).

Open <http://localhost:3000>. Two tabs on the same server can see each other. For internet multiplayer, deploy the Node server on a host supporting persistent WebSockets and share its URL. The lobby is a prototype relay, not production matchmaking or authoritative race validation.

## Generate and playtest

- On the welcome screen, enter a descriptive car concept and choose **Generate 3D car**. Tripo generation may consume account credits; avoid repeatedly clicking while a model is generating.
- The server sends the prompt to Tripo, checks the task status, securely downloads the resulting GLB to `public/generated-assets/`, then the browser loads it in place of the procedural car.
- Start the engine. Drive with **WASD** or **arrow keys**; **Space** brakes; **R** resets.
- Complete three laps and choose a feedback direction on the finish screen. Tell me what felt fun, what felt frustrating, and the next change. I’ll iterate after each playtest; say **“publish ready”** when you want to stop iteration and prepare a release build.

The API uses the Tripo text-to-model endpoint. The generated asset is stored on the game server; generated files should be included or separately persisted when packaging or deploying to ephemeral hosts. First load needs internet access for Three.js and fonts. This is an early playtest build, not a store-ready release.
