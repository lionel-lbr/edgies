import type { CreateGameOptions, EdgeId, GameState } from "./types";

export function createGame(_options: CreateGameOptions = {}): GameState {
  return {
    board: {
      vertices: [],
      edges: [],
      faces: [],
    },
    currentPlayer: "RED",
    scores: {
      RED: 0,
      BLUE: 0,
    },
    status: { kind: "playing" },
    history: [],
  };
}

export function playMove(state: GameState, edgeId: EdgeId): GameState {
  return {
    ...state,
    history: [
      ...state.history,
      {
        edgeId,
        playerId: state.currentPlayer,
      },
    ],
  };
}
