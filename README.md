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
