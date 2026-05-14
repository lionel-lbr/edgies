# Edgies

TypeScript prototype for Edgies, a two-player abstract strategy game based on edge control.

## Workspace

- `packages/core`: pure game model, rules, scoring, capture resolution, and AI.
- `packages/web`: React UI and local/remote client behavior.
- `packages/server`: authoritative Fastify/WebSocket multiplayer backend.

## Commands

```bash
pnpm install
pnpm test
pnpm lint
pnpm build
pnpm --filter @edgies/web dev
pnpm --filter @edgies/server dev
```

The current scaffold intentionally contains only placeholders for game creation and move application.
