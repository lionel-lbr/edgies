import { describe, expect, it } from "vitest";

import { createGame, playMove } from "../src/index";

describe("@edgies/core", () => {
  it("creates a placeholder game state", () => {
    const game = createGame();

    expect(game.currentPlayer).toBe("RED");
    expect(game.status).toEqual({ kind: "playing" });
    expect(game.scores).toEqual({ RED: 0, BLUE: 0 });
  });

  it("returns a new state when recording a placeholder move", () => {
    const game = createGame();
    const next = playMove(game, "edge-1");

    expect(next).not.toBe(game);
    expect(game.history).toHaveLength(0);
    expect(next.history).toEqual([{ edgeId: "edge-1", playerId: "RED" }]);
  });
});
