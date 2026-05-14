import { describe, expect, it } from "vitest";

import {
  EdgeAlreadyPlayedError,
  GameFinishedError,
  InvalidBoardSizeError,
  MalformedSerializedGameStateError,
  UnknownEdgeError,
  calculateScores,
  createGame,
  deserializeGame,
  getLegalMoves,
  getWinner,
  isFaceCompleted,
  playMove,
  serializeGame,
  type GameState,
} from "../src/index";

describe("createGame", () => {
  it.each([
    [1, 1, 4, 1],
    [2, 2, 12, 4],
    [4, 4, 40, 16],
    [8, 8, 144, 64],
  ])(
    "creates %ix%i boards with correct edge and face counts",
    (width, height, edgeCount, faceCount) => {
      const game = createGame(width, height);

      expect(game.board.edges).toHaveLength(edgeCount);
      expect(game.board.faces).toHaveLength(faceCount);
    },
  );

  it("rejects invalid grid sizes", () => {
    expect(() => createGame(0, 1)).toThrow(InvalidBoardSizeError);
    expect(() => createGame(1, 0)).toThrow(InvalidBoardSizeError);
    expect(() => createGame(9, 1)).toThrow(InvalidBoardSizeError);
    expect(() => createGame(1, 9)).toThrow(InvalidBoardSizeError);
    expect(() => createGame(1.5, 1)).toThrow(InvalidBoardSizeError);
  });

  it("assigns one adjacent face to outer edges and two to inner edges", () => {
    const game = createGame(2, 2);

    expect(edge(game, "h:0:0").adjacentFaceIds).toHaveLength(1);
    expect(edge(game, "v-edge:0:0").adjacentFaceIds).toHaveLength(1);
    expect(edge(game, "h:0:1").adjacentFaceIds).toHaveLength(2);
    expect(edge(game, "v-edge:1:0").adjacentFaceIds).toHaveLength(2);
  });

  it("starts with RED", () => {
    expect(createGame(1, 1).currentPlayer).toBe("RED");
  });
});

describe("legal moves", () => {
  it("returns all unplayed edges", () => {
    const game = createGame(1, 1);
    const next = playMove(game, "h:0:0");

    expect(getLegalMoves(game)).toEqual(["h:0:0", "h:0:1", "v-edge:0:0", "v-edge:1:0"]);
    expect(getLegalMoves(next)).toEqual(["h:0:1", "v-edge:0:0", "v-edge:1:0"]);
  });
});

describe("playMove", () => {
  it("marks the selected edge as played, assigns ownership, and alternates turn", () => {
    const game = createGame(1, 1);
    const next = playMove(game, "h:0:0");

    expect(edge(next, "h:0:0").played).toBe(true);
    expect(edge(next, "h:0:0").owner).toBe("RED");
    expect(next.currentPlayer).toBe("BLUE");
  });

  it("rejects unknown edge ids", () => {
    expect(() => playMove(createGame(1, 1), "missing")).toThrow(UnknownEdgeError);
  });

  it("rejects already played edges", () => {
    const game = playMove(createGame(1, 1), "h:0:0");

    expect(() => playMove(game, "h:0:0")).toThrow(EdgeAlreadyPlayedError);
  });

  it("does not mutate the previous state", () => {
    const game = createGame(1, 1);
    const previousEdges = game.board.edges;
    const next = playMove(game, "h:0:0");

    expect(next).not.toBe(game);
    expect(next.board.edges).not.toBe(previousEdges);
    expect(edge(game, "h:0:0").played).toBe(false);
    expect(game.moveHistory).toHaveLength(0);
  });

  it("completing a face flips all 4 boundary edges to current player", () => {
    const game = playMoves(createGame(1, 1), ["h:0:0", "v-edge:1:0", "h:0:1", "v-edge:0:0"]);

    expect(isFaceCompleted(game, "f:0:0")).toBe(true);
    expect(faceEdges(game, "f:0:0").map((candidate) => candidate.owner)).toEqual([
      "BLUE",
      "BLUE",
      "BLUE",
      "BLUE",
    ]);
  });

  it("completing a face can steal edges from the other player", () => {
    const game = playMoves(createGame(1, 1), ["h:0:0", "v-edge:1:0", "h:0:1", "v-edge:0:0"]);

    expect(edge(game, "h:0:0").owner).toBe("BLUE");
    expect(edge(game, "h:0:1").owner).toBe("BLUE");
    expect(game.scores).toEqual({ RED: 0, BLUE: 4 });
  });

  it("completing an adjacent face later can flip the shared edge again", () => {
    const game = playMoves(createGame(2, 1), [
      "h:0:0",
      "h:1:0",
      "h:0:1",
      "v-edge:1:0",
      "h:1:1",
      "v-edge:0:0",
      "v-edge:2:0",
    ]);

    expect(game.moveHistory[5]?.completedFaceIds).toEqual(["f:0:0"]);
    expect(game.moveHistory[6]?.completedFaceIds).toEqual(["f:1:0"]);
    expect(edge(game, "v-edge:1:0").owner).toBe("RED");
  });

  it("one move can complete two faces", () => {
    const game = playMoves(createGame(2, 1), [
      "h:0:0",
      "h:1:0",
      "h:0:1",
      "h:1:1",
      "v-edge:0:0",
      "v-edge:2:0",
      "v-edge:1:0",
    ]);

    expect(game.moveHistory.at(-1)?.completedFaceIds).toEqual(["f:0:0", "f:1:0"]);
    expect(edge(game, "v-edge:1:0").owner).toBe("RED");
  });

  it("records player, edgeId, completedFaceIds, and scoresAfterMove", () => {
    const game = playMoves(createGame(1, 1), ["h:0:0", "v-edge:1:0", "h:0:1", "v-edge:0:0"]);

    expect(game.moveHistory.at(-1)).toEqual({
      player: "BLUE",
      edgeId: "v-edge:0:0",
      completedFaceIds: ["f:0:0"],
      scoresAfterMove: { RED: 0, BLUE: 4 },
    });
  });
});

describe("scores and completion", () => {
  it("recomputes scores from edge ownership", () => {
    const game = playMoves(createGame(1, 1), ["h:0:0", "v-edge:1:0"]);

    expect(calculateScores(game)).toEqual({ RED: 1, BLUE: 1 });
  });

  it("ends the game when all edges are played and rejects later moves", () => {
    const game = playMoves(createGame(1, 1), ["h:0:0", "v-edge:1:0", "h:0:1", "v-edge:0:0"]);

    expect(game.status).toBe("FINISHED");
    expect(getLegalMoves(game)).toEqual([]);
    expect(() => playMove(game, "h:0:0")).toThrow(GameFinishedError);
  });

  it("calculates a winner", () => {
    const game = playMoves(createGame(1, 1), ["h:0:0", "v-edge:1:0", "h:0:1", "v-edge:0:0"]);

    expect(game.winner).toBe("BLUE");
    expect(getWinner(game)).toBe("BLUE");
  });

  it("calculates a draw", () => {
    const base = createGame(1, 1);
    const game: GameState = {
      ...base,
      board: {
        ...base.board,
        edges: base.board.edges.map((candidate, index) => ({
          ...candidate,
          played: true,
          owner: index < 2 ? "RED" : "BLUE",
        })),
      },
      scores: { RED: 2, BLUE: 2 },
      status: "FINISHED",
      winner: "DRAW",
    };

    expect(game.winner).toBe("DRAW");
    expect(getWinner(game)).toBe("DRAW");
  });
});

describe("serialization", () => {
  it("roundtrips and preserves state", () => {
    const game = playMoves(createGame(2, 1), ["h:0:0", "h:1:0", "h:0:1"]);

    expect(deserializeGame(serializeGame(game))).toEqual(game);
  });

  it("rejects malformed serialized state", () => {
    expect(() => deserializeGame("{")).toThrow(MalformedSerializedGameStateError);
    expect(() => deserializeGame(JSON.stringify({ status: "PLAYING" }))).toThrow(
      MalformedSerializedGameStateError,
    );
  });
});

function playMoves(game: GameState, edgeIds: readonly string[]): GameState {
  return edgeIds.reduce((state, edgeId) => playMove(state, edgeId), game);
}

function edge(game: GameState, edgeId: string) {
  const found = game.board.edges.find((candidate) => candidate.id === edgeId);

  if (found === undefined) {
    throw new Error(`Missing edge in test: ${edgeId}`);
  }

  return found;
}

function faceEdges(game: GameState, faceId: string) {
  const face = game.board.faces.find((candidate) => candidate.id === faceId);

  if (face === undefined) {
    throw new Error(`Missing face in test: ${faceId}`);
  }

  return face.edgeIds.map((edgeId) => edge(game, edgeId));
}
