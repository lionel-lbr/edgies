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

AI is intentionally not implemented yet.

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
