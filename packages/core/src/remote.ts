import type { GameState, PlayerId } from "./types.js";

export type ClientMessage =
  | {
      readonly type: "CREATE_ROOM";
      readonly payload: {
        readonly width: number;
        readonly height: number;
      };
    }
  | {
      readonly type: "JOIN_ROOM";
      readonly payload: {
        readonly roomId: string;
      };
    }
  | {
      readonly type: "PLAY_MOVE";
      readonly payload: {
        readonly roomId: string;
        readonly edgeId: string;
      };
    };

export type ServerMessage =
  | {
      readonly type: "ROOM_CREATED";
      readonly payload: {
        readonly roomId: string;
        readonly player: PlayerId;
      };
    }
  | {
      readonly type: "ROOM_JOINED";
      readonly payload: {
        readonly roomId: string;
        readonly player: PlayerId;
      };
    }
  | {
      readonly type: "GAME_STATE";
      readonly payload: {
        readonly state: GameState;
      };
    }
  | {
      readonly type: "ERROR";
      readonly payload: {
        readonly message: string;
      };
    }
  | {
      readonly type: "PLAYER_CONNECTED";
      readonly payload: {
        readonly player: PlayerId;
      };
    }
  | {
      readonly type: "PLAYER_DISCONNECTED";
      readonly payload: {
        readonly player: PlayerId;
      };
    };
