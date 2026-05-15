import { describe, expect, it } from "vitest";

import {
  NoLegalMovesError,
  calculateScores,
  chooseAiMove,
  createGame,
  getLegalMoves,
  playMove,
  serializeGame,
  type GameState,
  type PlayerId,
} from "../src/index";

describe("chooseAiMove", () => {
  it("easy returns a legal move", () => {
    const game = createGame(4, 4);

    expect(getLegalMoves(game)).toContain(chooseAiMove(game, "easy"));
  });

  it("medium returns a legal move", () => {
    const game = createGame(4, 4);

    expect(getLegalMoves(game)).toContain(chooseAiMove(game, "medium"));
  });

  it("difficult returns a legal move", () => {
    const game = createGame(4, 4);

    expect(getLegalMoves(game)).toContain(chooseAiMove(game, "difficult"));
  });

  it("throws when no legal moves exist", () => {
    const game = playMoves(createGame(1, 1), ["h:0:0", "h:0:1", "v-edge:0:0", "v-edge:1:0"]);

    expect(() => chooseAiMove(game, "easy")).toThrow(NoLegalMovesError);
    expect(() => chooseAiMove(game, "medium")).toThrow(NoLegalMovesError);
    expect(() => chooseAiMove(game, "difficult")).toThrow(NoLegalMovesError);
  });

  it("medium chooses an immediate capture when available", () => {
    const game = withPlayedEdges(createGame(1, 1), {
      "h:0:0": "RED",
      "h:0:1": "BLUE",
      "v-edge:1:0": "RED",
    });

    expect(chooseAiMove(game, "medium")).toBe("v-edge:0:0");
  });

  it("medium prefers a double-face completion over a single-face completion", () => {
    const game = withPlayedEdges(createGame(2, 2), {
      "h:0:0": "RED",
      "h:1:0": "BLUE",
      "h:0:1": "RED",
      "h:0:2": "BLUE",
      "h:1:2": "RED",
      "v-edge:0:0": "BLUE",
      "v-edge:0:1": "RED",
      "v-edge:1:0": "BLUE",
      "v-edge:2:0": "RED",
      "v-edge:2:1": "BLUE",
    });

    expect(chooseAiMove(game, "medium")).toBe("h:1:1");
  });

  it("medium avoids creating a 3-edge face when a safe move exists", () => {
    const game = withPlayedEdges(createGame(2, 1), {
      "h:0:1": "RED",
      "v-edge:0:0": "BLUE",
    });

    expect(chooseAiMove(game, "medium")).toBe("h:1:0");
  });

  it("difficult completes an obvious immediate capture", () => {
    const game = withPlayedEdges(createGame(1, 1), {
      "h:0:0": "RED",
      "h:0:1": "BLUE",
      "v-edge:1:0": "RED",
    });

    expect(chooseAiMove(game, "difficult")).toBe("v-edge:0:0");
  });

  it("difficult does not mutate the input GameState", () => {
    const game = playMoves(createGame(2, 2), ["h:0:0", "h:1:0", "v-edge:0:0"]);
    const before = serializeGame(game);

    chooseAiMove(game, "difficult");

    expect(serializeGame(game)).toBe(before);
  });

  it("difficult completes quickly on 8x8", () => {
    const game = createGame(8, 8);
    const startedAt = Date.now();
    const move = chooseAiMove(game, "difficult");

    expect(getLegalMoves(game)).toContain(move);
    expect(Date.now() - startedAt).toBeLessThan(1_500);
  });

  it.each([
    [1, 1],
    [2, 2],
    [4, 4],
    [8, 8],
  ])("difficult works on %ix%i boards", (width, height) => {
    const game = createGame(width, height);

    expect(getLegalMoves(game)).toContain(chooseAiMove(game, "difficult"));
  });

  it("repeated difficult calls on the same state are deterministic", () => {
    const game = playMoves(createGame(2, 2), ["h:0:0", "h:1:0", "v-edge:0:0"]);

    expect(chooseAiMove(game, "difficult")).toBe(chooseAiMove(game, "difficult"));
  });
});

function playMoves(game: GameState, edgeIds: readonly string[]): GameState {
  return edgeIds.reduce((state, edgeId) => playMove(state, edgeId), game);
}

function withPlayedEdges(
  game: GameState,
  ownersByEdgeId: Readonly<Record<string, PlayerId>>,
): GameState {
  const board = {
    ...game.board,
    edges: game.board.edges.map((edge) => {
      const owner = ownersByEdgeId[edge.id];

      if (owner === undefined) {
        return edge;
      }

      return {
        ...edge,
        owner,
        played: true,
      };
    }),
  };
  const nextGame = {
    ...game,
    board,
  };

  return {
    ...nextGame,
    scores: calculateScores(nextGame),
  };
}
