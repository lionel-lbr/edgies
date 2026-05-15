import type { AiDifficulty } from "@edgies/core";

export type GameMode = "human-vs-human" | "human-vs-ai";

export type StartGameOptions = {
  readonly mode: GameMode;
  readonly width: number;
  readonly height: number;
  readonly aiDifficulty: AiDifficulty;
};

export type GamePhase = "start" | "playing";
