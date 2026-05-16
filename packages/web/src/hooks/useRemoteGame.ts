import {
  getLegalMoves,
  type ClientMessage,
  type GameState,
  type PlayerId,
  type ServerMessage,
} from "@edgies/core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { RemoteGameOptions } from "../types";

type ConnectionStatus = "connecting" | "connected" | "disconnected";

export type RemoteGameController = {
  readonly connectionStatus: ConnectionStatus;
  readonly roomId: string | null;
  readonly player: PlayerId | null;
  readonly game: GameState | null;
  readonly errors: readonly string[];
  readonly legalMoves: readonly string[];
  readonly canClickEdges: boolean;
  readonly playEdge: (edgeId: string) => void;
};

export function useRemoteGame(options: RemoteGameOptions): RemoteGameController {
  const socketRef = useRef<WebSocket | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("connecting");
  const [roomId, setRoomId] = useState<string | null>(
    options.action === "join" ? options.roomId : null,
  );
  const [player, setPlayer] = useState<PlayerId | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    const socket = new WebSocket(options.serverUrl);
    socketRef.current = socket;
    setConnectionStatus("connecting");
    setErrors([]);
    setGame(null);
    setPlayer(null);
    setRoomId(options.action === "join" ? options.roomId : null);

    socket.addEventListener("open", () => {
      setConnectionStatus("connected");
      sendMessage(socket, initialMessage(options));
    });

    socket.addEventListener("message", (event) => {
      handleServerMessage(parseServerMessage(event.data));
    });

    socket.addEventListener("close", () => {
      setConnectionStatus("disconnected");
    });

    socket.addEventListener("error", () => {
      setErrors((current) => [...current, "WebSocket connection error."]);
    });

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [options]);

  const legalMoves = useMemo(() => (game === null ? [] : getLegalMoves(game)), [game]);
  const canClickEdges =
    connectionStatus === "connected" &&
    game !== null &&
    player !== null &&
    game.status === "PLAYING" &&
    game.currentPlayer === player;

  const playEdge = useCallback(
    (edgeId: string) => {
      const socket = socketRef.current;

      if (!canClickEdges || socket === null || roomId === null) {
        return;
      }

      sendMessage(socket, {
        type: "PLAY_MOVE",
        payload: {
          roomId,
          edgeId,
        },
      });
    },
    [canClickEdges, roomId],
  );

  function handleServerMessage(message: ServerMessage | null): void {
    if (message === null) {
      setErrors((current) => [...current, "Received malformed server message."]);
      return;
    }

    if (message.type === "ROOM_CREATED" || message.type === "ROOM_JOINED") {
      setRoomId(message.payload.roomId);
      setPlayer(message.payload.player);
      return;
    }

    if (message.type === "GAME_STATE") {
      setGame(message.payload.state);
      return;
    }

    if (message.type === "ERROR") {
      setErrors((current) => [...current, message.payload.message]);
    }
  }

  return {
    connectionStatus,
    roomId,
    player,
    game,
    errors,
    legalMoves,
    canClickEdges,
    playEdge,
  };
}

function initialMessage(options: RemoteGameOptions): ClientMessage {
  if (options.action === "create") {
    return {
      type: "CREATE_ROOM",
      payload: {
        width: options.width,
        height: options.height,
      },
    };
  }

  return {
    type: "JOIN_ROOM",
    payload: {
      roomId: options.roomId,
    },
  };
}

function sendMessage(socket: WebSocket, message: ClientMessage): void {
  socket.send(JSON.stringify(message));
}

function parseServerMessage(data: unknown): ServerMessage | null {
  if (typeof data !== "string") {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(data);
    return isServerMessage(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isServerMessage(value: unknown): value is ServerMessage {
  if (!isRecord(value) || typeof value.type !== "string" || !isRecord(value.payload)) {
    return false;
  }

  if (value.type === "ROOM_CREATED" || value.type === "ROOM_JOINED") {
    return typeof value.payload.roomId === "string" && isPlayer(value.payload.player);
  }

  if (value.type === "GAME_STATE") {
    return isRecord(value.payload.state);
  }

  if (value.type === "ERROR") {
    return typeof value.payload.message === "string";
  }

  if (value.type === "PLAYER_CONNECTED" || value.type === "PLAYER_DISCONNECTED") {
    return isPlayer(value.payload.player);
  }

  return false;
}

function isPlayer(value: unknown): value is PlayerId {
  return value === "RED" || value === "BLUE";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
