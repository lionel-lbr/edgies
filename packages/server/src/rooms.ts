import {
  createGame,
  playMove,
  type ClientMessage,
  type GameState,
  type PlayerId,
  type ServerMessage,
} from "@edgies/core";
import { randomUUID } from "node:crypto";
import type WebSocket from "ws";

type Room = {
  readonly roomId: string;
  readonly width: number;
  readonly height: number;
  state: GameState;
  redConnection: WebSocket | null;
  blueConnection: WebSocket | null;
  readonly createdAt: Date;
  updatedAt: Date;
};

type PlayerAssignment = {
  readonly roomId: string;
  readonly player: PlayerId;
};

export type RoomManager = {
  readonly handleConnection: (socket: WebSocket) => void;
  readonly rooms: ReadonlyMap<string, Room>;
};

export function createRoomManager(): RoomManager {
  const rooms = new Map<string, Room>();
  const assignments = new WeakMap<WebSocket, PlayerAssignment>();

  function handleConnection(socket: WebSocket): void {
    socket.on("message", (data) => {
      handleMessage(socket, data);
    });

    socket.on("close", () => {
      handleDisconnect(socket);
    });
  }

  function handleMessage(socket: WebSocket, data: WebSocket.RawData): void {
    const message = parseClientMessage(data);

    if (message.kind === "malformed") {
      sendError(socket, "Malformed message.");
      return;
    }

    if (message.kind === "unknown") {
      sendError(socket, "Unknown message type.");
      return;
    }

    if (message.message.type === "CREATE_ROOM") {
      createRoom(socket, message.message);
      return;
    }

    if (message.message.type === "JOIN_ROOM") {
      joinRoom(socket, message.message);
      return;
    }

    playRemoteMove(socket, message.message);
  }

  function createRoom(
    socket: WebSocket,
    message: Extract<ClientMessage, { readonly type: "CREATE_ROOM" }>,
  ): void {
    if (assignments.has(socket)) {
      sendError(socket, "Socket is already assigned to a room.");
      return;
    }

    let state: GameState;

    try {
      state = createGame(message.payload.width, message.payload.height);
    } catch (error) {
      sendError(socket, errorMessage(error));
      return;
    }

    const roomId = randomUUID();
    const now = new Date();
    const room: Room = {
      roomId,
      width: message.payload.width,
      height: message.payload.height,
      state,
      redConnection: socket,
      blueConnection: null,
      createdAt: now,
      updatedAt: now,
    };

    rooms.set(roomId, room);
    assignments.set(socket, { roomId, player: "RED" });
    send(socket, { type: "ROOM_CREATED", payload: { roomId, player: "RED" } });
    send(socket, { type: "PLAYER_CONNECTED", payload: { player: "RED" } });
    sendGameState(room);
  }

  function joinRoom(
    socket: WebSocket,
    message: Extract<ClientMessage, { readonly type: "JOIN_ROOM" }>,
  ): void {
    if (assignments.has(socket)) {
      sendError(socket, "Socket is already assigned to a room.");
      return;
    }

    const room = rooms.get(message.payload.roomId);

    if (room === undefined) {
      sendError(socket, "Invalid room id.");
      return;
    }

    if (room.blueConnection !== null) {
      sendError(socket, "Room already has two active players.");
      return;
    }

    room.blueConnection = socket;
    room.updatedAt = new Date();
    assignments.set(socket, { roomId: room.roomId, player: "BLUE" });
    send(socket, { type: "ROOM_JOINED", payload: { roomId: room.roomId, player: "BLUE" } });
    broadcast(room, { type: "PLAYER_CONNECTED", payload: { player: "BLUE" } });
    sendGameState(room);
  }

  function playRemoteMove(
    socket: WebSocket,
    message: Extract<ClientMessage, { readonly type: "PLAY_MOVE" }>,
  ): void {
    const assignment = assignments.get(socket);

    if (assignment === undefined) {
      sendError(socket, "PLAY_MOVE rejected because this socket has not joined a room.");
      return;
    }

    if (assignment.roomId !== message.payload.roomId) {
      sendError(socket, "PLAY_MOVE rejected for invalid room id.");
      return;
    }

    const room = rooms.get(assignment.roomId);

    if (room === undefined) {
      sendError(socket, "Invalid room id.");
      return;
    }

    if (room.state.currentPlayer !== assignment.player) {
      sendError(socket, "PLAY_MOVE rejected because it is not this player's turn.");
      return;
    }

    try {
      room.state = playMove(room.state, message.payload.edgeId);
      room.updatedAt = new Date();
      sendGameState(room);
    } catch (error) {
      sendError(socket, errorMessage(error));
    }
  }

  function handleDisconnect(socket: WebSocket): void {
    const assignment = assignments.get(socket);

    if (assignment === undefined) {
      return;
    }

    const room = rooms.get(assignment.roomId);

    if (room === undefined) {
      return;
    }

    if (assignment.player === "RED" && room.redConnection === socket) {
      room.redConnection = null;
    }

    if (assignment.player === "BLUE" && room.blueConnection === socket) {
      room.blueConnection = null;
    }

    room.updatedAt = new Date();
    broadcast(room, { type: "PLAYER_DISCONNECTED", payload: { player: assignment.player } });
  }

  function sendGameState(room: Room): void {
    broadcast(room, { type: "GAME_STATE", payload: { state: room.state } });
  }

  function broadcast(room: Room, message: ServerMessage): void {
    if (room.redConnection !== null) {
      send(room.redConnection, message);
    }

    if (room.blueConnection !== null) {
      send(room.blueConnection, message);
    }
  }

  return {
    handleConnection,
    rooms,
  };
}

type ParseResult =
  | { readonly kind: "valid"; readonly message: ClientMessage }
  | { readonly kind: "unknown" }
  | { readonly kind: "malformed" };

function parseClientMessage(data: WebSocket.RawData): ParseResult {
  try {
    const parsed: unknown = JSON.parse(rawDataToText(data));

    if (isClientMessage(parsed)) {
      return { kind: "valid", message: parsed };
    }

    if (
      isRecord(parsed) &&
      typeof parsed.type === "string" &&
      !isKnownClientMessageType(parsed.type)
    ) {
      return { kind: "unknown" };
    }

    return { kind: "malformed" };
  } catch {
    return { kind: "malformed" };
  }
}

function isKnownClientMessageType(type: string): boolean {
  return type === "CREATE_ROOM" || type === "JOIN_ROOM" || type === "PLAY_MOVE";
}

function rawDataToText(data: WebSocket.RawData): string {
  if (typeof data === "string") {
    return data;
  }

  if (Buffer.isBuffer(data)) {
    return data.toString("utf8");
  }

  if (Array.isArray(data)) {
    return Buffer.concat(data).toString("utf8");
  }

  return Buffer.from(data).toString("utf8");
}

function isClientMessage(value: unknown): value is ClientMessage {
  if (!isRecord(value) || typeof value.type !== "string" || !isRecord(value.payload)) {
    return false;
  }

  if (value.type === "CREATE_ROOM") {
    return typeof value.payload.width === "number" && typeof value.payload.height === "number";
  }

  if (value.type === "JOIN_ROOM") {
    return typeof value.payload.roomId === "string";
  }

  if (value.type === "PLAY_MOVE") {
    return typeof value.payload.roomId === "string" && typeof value.payload.edgeId === "string";
  }

  return false;
}

function send(socket: WebSocket, message: ServerMessage): void {
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // A disconnecting socket may reject a late broadcast; room cleanup handles the close event.
  }
}

function sendError(socket: WebSocket, message: string): void {
  send(socket, { type: "ERROR", payload: { message } });
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown server error.";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
