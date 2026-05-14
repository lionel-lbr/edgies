# Edgies — Agent Instructions

## Project goal

Build a TypeScript prototype for **Edgies**, a two-player abstract strategy game based on edge control.

The project must support:

- local human vs human play
- local human vs AI play
- remote human vs human play
- future AI and multiplayer evolution

## Architecture

Use a pnpm monorepo:

```text
packages/
  core/      # pure game rules and AI
  web/       # React frontend
  server/    # Fastify/WebSocket backend
```

### Package responsibilities

`packages/core`:

- owns all game rules
- owns board generation
- owns scoring
- owns capture resolution
- owns AI move selection
- must not depend on React, DOM, Fastify, WebSocket, or Node-specific APIs unless strictly necessary

`packages/web`:

- owns UI rendering
- owns local user interaction
- owns remote client connection
- must consume `packages/core`
- must not duplicate game rules

`packages/server`:

- owns remote rooms
- owns authoritative multiplayer state
- validates remote moves using `packages/core`
- must not duplicate game rules

## Core rule: no duplicated rules

Game logic must exist only in `packages/core`.

Do not reimplement these in `web` or `server`:

- move validation
- turn progression
- face completion
- edge flipping
- scoring
- winner calculation
- legal move generation

Frontend may use core helpers for UI hints, but the backend remains authoritative in remote mode.

## Game model

Model the board as a graph, not as a visual grid.

Use these domain concepts:

- `Vertex`
- `Edge`
- `Face`
- `GameState`
- `Move`
- `PlayerId`

A square grid is only one board generator. The model should allow future polygonal boards.

## Game rules

For a grid of width `W` and height `H`:

- vertices are arranged as `(W + 1) × (H + 1)`
- horizontal and vertical edges connect adjacent vertices
- faces are the `W × H` boxes
- each square face has 4 boundary edges
- an outer edge belongs to 1 face
- an inner edge belongs to 2 faces

Prototype constraints:

- grid size must be from `1×1` to `8×8`
- exactly two players: `RED` and `BLUE`
- default player order: RED first, BLUE second
- players alternate turns
- on a turn, the current player selects one unplayed edge
- the selected edge becomes played and owned by the current player
- after the move, all adjacent faces are checked
- if a face has all boundary edges played, all boundary edges of that face become owned by the current player
- boxes/faces are not owned
- only edges are owned
- edge ownership can change multiple times during the game
- shared edges can be flipped later by adjacent face completion
- completing a face does not grant an extra turn
- if one move completes multiple faces, resolve all of them for the current player
- score is the number of currently owned edges
- game ends when all edges are played
- winner is the player with the highest edge count
- equal score means draw

## State management

`GameState` must be immutable from the caller’s perspective.

Rules:

- `playMove(state, edgeId)` must never mutate `state`
- always return a new `GameState`
- prefer pure functions
- avoid hidden global state
- avoid random behavior in core except for explicit AI random selection
- serialization/deserialization must roundtrip cleanly

## Error handling

Use explicit domain errors for invalid game operations.

Examples:

- invalid board size
- unknown edge id
- already played edge
- move attempted after game finished
- malformed serialized game state
- wrong player in remote mode

Do not silently ignore invalid operations.

## AI rules

AI must always return a legal move.

Difficulty levels:

- `easy`: random legal move
- `medium`: basic tactical heuristic
- `difficult`: depth-limited minimax with alpha-beta pruning and memoization

Constraints:

- do not attempt exhaustive full-tree search on large boards
- 8×8 boards are too large for full search
- use a time budget for difficult AI
- difficult AI must degrade gracefully if the budget expires
- prefer deterministic tie-breaking where practical
- tests must ensure returned AI moves are legal

## Remote multiplayer rules

The server is authoritative.

Client responsibilities:

- render latest server state
- send requested edge clicks
- never assume a remote move is valid until confirmed by server

Server responsibilities:

- own room state
- assign players
- validate turns
- validate moves through `packages/core`
- broadcast updated game state
- reject illegal moves
- avoid trusting client-supplied game state

Remote mode must use typed WebSocket messages.

## Frontend rules

Use React + TypeScript.

Board rendering:

- use SVG
- edges are clickable lines
- vertices may be rendered as dots
- unplayed edges are neutral
- RED-owned edges are red
- BLUE-owned edges are blue
- disabled/played edges are not clickable
- hover should highlight playable edges

UI must show:

- selected mode
- grid size
- current player
- scores
- move history
- game status
- winner/draw
- new game action

Modes:

- local human vs human
- local human vs AI
- remote human vs human

## Testing rules

Use Vitest.

Every non-trivial change to `packages/core` or `packages/server` requires tests.

Core tests must cover:

- board generation edge counts
- face counts
- inner vs outer edge adjacency
- legal move generation
- move application
- turn alternation
- invalid move rejection
- face completion
- edge flipping
- shared edge re-flipping
- multi-face completion from one move
- score recomputation
- game completion
- winner/draw detection
- immutability of `playMove`
- serialization/deserialization roundtrip
- AI returns legal moves

Known edge counts:

- `1×1`: 4 edges, 1 face
- `2×2`: 12 edges, 4 faces
- `4×4`: 40 edges, 16 faces
- `8×8`: 144 edges, 64 faces

## TypeScript rules

Use strict TypeScript.

Rules:

- avoid `any`
- prefer explicit domain types
- prefer discriminated unions for messages
- prefer readonly data where practical
- keep functions small and named
- avoid large god files
- avoid circular dependencies
- avoid duplicated constants across packages

## Style

Keep the prototype simple.

Avoid:

- unnecessary frameworks
- unnecessary persistence
- database setup
- authentication
- complex animations
- premature optimization
- over-abstracted generic engines

Prefer:

- readable code
- explicit state transitions
- small tests
- clear domain naming
- simple UI
- stable architecture

## Commands

The following commands should work:

```bash
pnpm install
pnpm test
pnpm --filter @edgies/web dev
pnpm --filter @edgies/server dev
```

## Critical reminders

- Edgies is not classic Dots and Boxes.
- Faces are not owned.
- Only edges are owned.
- Capturing a face flips its boundary edges.
- Shared edges can flip multiple times.
- Server is authoritative in remote mode.
- Game rules belong only in `packages/core`.
