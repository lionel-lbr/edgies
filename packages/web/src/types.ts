import type { AiDifficulty } from "@edgies/core";

export type GameMode = "human-vs-human" | "human-vs-ai";
export type StartMode = GameMode | "remote-human-vs-human";

export type StartGameOptions = {
  readonly mode: GameMode;
  readonly width: number;
  readonly height: number;
  readonly aiDifficulty: AiDifficulty;
};

export type RemoteGameOptions =
  | {
      readonly action: "create";
      readonly serverUrl: string;
      readonly width: number;
      readonly height: number;
    }
  | {
      readonly action: "join";
      readonly serverUrl: string;
      readonly roomId: string;
    };

export type GamePhase = "start" | "local" | "remote";
