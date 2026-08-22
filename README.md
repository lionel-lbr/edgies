# Edgies

TypeScript prototype for Edgies, a two-player abstract strategy game based on edge control.

## Workspace

- `packages/core`: pure game model, rules, scoring, capture resolution, and AI.
- `packages/web`: React UI and local/remote client behavior.
- `packages/server`: authoritative Fastify/WebSocket multiplayer backend.

## Core API

`@edgies/core` currently owns the complete local game engine:

- `createGame(width, height)`
- `getLegalMoves(state)`
- `playMove(state, edgeId)`
- `calculateScores(state)`
- `isFaceCompleted(state, faceId)`
- `getWinner(state)`
- `serializeGame(state)`
- `deserializeGame(serialized)`
- `chooseAiMove(state, difficulty)`

AI supports `easy`, `medium`, and `difficult` difficulty levels.

## Commands

```bash
pnpm install
pnpm test
pnpm lint
pnpm build
pnpm --filter @edgies/web dev
pnpm --filter @edgies/server dev
```

Game rules belong only in `packages/core`; web and server consume the public API.

## Remote Play

Start the authoritative WebSocket server:

```bash
pnpm --filter @edgies/server dev
```

Start the web app:

```bash
pnpm --filter @edgies/web dev
```

Open `http://localhost:5173/` in two browser tabs.

1. In the first tab, choose `Remote human vs human`, keep `ws://localhost:3000/ws`, select a grid size, and click `Create room`.
2. Copy the displayed room id.
3. In the second tab, choose `Remote human vs human`, enter the same WebSocket URL and room id, then click `Join room`.
4. RED plays first in the first tab. BLUE plays in the second tab.

Current remote limitations:

- In-memory rooms only; restarting the server clears rooms.
- No authentication, persistence, matchmaking, spectators, or reconnect recovery.
- The server is authoritative; clients only send requested actions.

## Container Configuration

Edgies builds two independent containers from the repository root.

### Web Container

The web image is built by `packages/web/Dockerfile`.

- Runtime image: `nginx:1.27-alpine`
- Exposed port: `80`
- Static files: copied from `packages/web/dist` to `/usr/share/nginx/html`
- Nginx config: `packages/web/nginx.conf`
- Routing: `try_files $uri $uri/ /index.html` for the React app

The web container does not proxy API or WebSocket traffic. The browser connects
directly to the server WebSocket endpoint.

The default remote server URL is compiled into the frontend at build time:

```bash
VITE_EDGIES_API_WS_URL=wss://edgies-api.lbr-labs.com/ws
```

If the variable is not set during a local Vite build, the UI falls back to:

```text
ws://localhost:3000/ws
```

Players can still edit the server URL from the remote game start screen.

### Server Container

The server image is built by `packages/server/Dockerfile`.

- Runtime image: `node:20-alpine`
- Exposed port: `3000`
- Start command: `node packages/server/dist/index.js`
- Health endpoint: `GET /health`
- WebSocket endpoint: `GET /ws`

Runtime environment:

```bash
NODE_ENV=production
HOST=0.0.0.0
PORT=3000
CORS_ORIGIN=https://edgies.lbr-labs.com
```

`HOST` and `PORT` control where Fastify listens. `CORS_ORIGIN` is a
comma-separated list of allowed browser origins for HTTP preflight and
WebSocket origin checks. `http://localhost:5173` is always allowed for local
development.

Backend health check:

```bash
curl http://localhost:3000/health
```

Expected response:

```json
{ "status": "ok" }
```

## Publishing Images

Use the root package scripts to build and push one image at a time:

```bash
pnpm publish:web
pnpm publish:server
```

The scripts call `scripts/publish-images.sh` with the target package:

```bash
bash scripts/publish-images.sh web
bash scripts/publish-images.sh server
```

Defaults:

```bash
PUSH_REGISTRY=registry.cluster-k
IMAGE_TAG=latest
```

Default image names:

```text
registry.cluster-k/edgies-web:latest
registry.cluster-k/edgies-server:latest
```

Publish a specific version:

```bash
IMAGE_TAG=0.1.0 pnpm publish:web
IMAGE_TAG=0.1.0 pnpm publish:server
```

Build the web image with a different default WebSocket endpoint:

```bash
VITE_EDGIES_API_WS_URL=wss://example.com/ws IMAGE_TAG=0.1.0 pnpm publish:web
```
