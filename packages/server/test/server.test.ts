import type { ServerMessage } from "@edgies/core";
import { describe, expect, it } from "vitest";
import type WebSocket from "ws";

import { buildServer } from "../src/app";

type TestClient = {
  readonly socket: WebSocket;
  readonly send: (message: unknown) => void;
  readonly sendRaw: (message: string) => void;
  readonly close: () => void;
  readonly receiveType: <TType extends ServerMessage["type"]>(
    type: TType,
  ) => Promise<Extract<ServerMessage, { readonly type: TType }>>;
};

describe("@edgies/server", () => {
  it("responds to health checks", async () => {
    const app = await buildServer();

    try {
      const response = await app.inject({
        method: "GET",
        url: "/health",
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        ok: true,
        service: "@edgies/server",
      });
    } finally {
      await app.close();
    }
  });

  it("can create a room with a valid core GameState and assigns RED", async () => {
    await withWsClients(1, async ([red]) => {
      red.send({ type: "CREATE_ROOM", payload: { width: 4, height: 4 } });

      const created = await red.receiveType("ROOM_CREATED");
      const state = await red.receiveType("GAME_STATE");

      expect(created.payload.player).toBe("RED");
      expect(created.payload.roomId).toHaveLength(36);
      expect(state.payload.state.board.edges).toHaveLength(40);
      expect(state.payload.state.currentPlayer).toBe("RED");
    });
  });

  it("can join an existing room and assigns BLUE", async () => {
    await withWsClients(2, async ([red, blue]) => {
      const roomId = await createRoom(red, 2, 2);

      blue.send({ type: "JOIN_ROOM", payload: { roomId } });

      const joined = await blue.receiveType("ROOM_JOINED");
      const connected = await red.receiveType("PLAYER_CONNECTED");

      expect(joined.payload).toEqual({ roomId, player: "BLUE" });
      expect(connected.payload.player).toBe("BLUE");
    });
  });

  it("rejects a third player", async () => {
    await withWsClients(3, async ([red, blue, third]) => {
      const roomId = await createRoom(red, 2, 2);
      await joinRoom(blue, roomId);

      third.send({ type: "JOIN_ROOM", payload: { roomId } });

      await expectError(third, /two active players/u);
    });
  });

  it("rejects invalid room ids", async () => {
    await withWsClients(1, async ([socket]) => {
      socket.send({ type: "JOIN_ROOM", payload: { roomId: "missing" } });

      await expectError(socket, /Invalid room id/u);
    });
  });

  it("rejects malformed messages and unknown message types", async () => {
    await withWsClients(1, async ([socket]) => {
      socket.sendRaw("not-json");
      await expectError(socket, /Malformed/u);

      socket.send({ type: "NOPE", payload: {} });
      await expectError(socket, /Unknown message type/u);
    });
  });

  it("rejects PLAY_MOVE before joining or creating a room", async () => {
    await withWsClients(1, async ([socket]) => {
      socket.send({ type: "PLAY_MOVE", payload: { roomId: "x", edgeId: "h:0:0" } });

      await expectError(socket, /has not joined/u);
    });
  });

  it("rejects moves from the wrong player", async () => {
    await withWsClients(2, async ([red, blue]) => {
      const roomId = await createAndJoin(red, blue, 2, 2);

      blue.send({ type: "PLAY_MOVE", payload: { roomId, edgeId: "h:0:0" } });

      await expectError(blue, /not this player's turn/u);
    });
  });

  it("accepts valid moves, broadcasts GAME_STATE, alternates turns, and uses core transition", async () => {
    await withWsClients(2, async ([red, blue]) => {
      const roomId = await createAndJoin(red, blue, 2, 2);

      red.send({ type: "PLAY_MOVE", payload: { roomId, edgeId: "h:0:0" } });

      const redState = await red.receiveType("GAME_STATE");
      const blueState = await blue.receiveType("GAME_STATE");

      expect(redState.payload.state).toEqual(blueState.payload.state);
      expect(redState.payload.state.currentPlayer).toBe("BLUE");
      expect(redState.payload.state.moveHistory).toEqual([
        {
          player: "RED",
          edgeId: "h:0:0",
          completedFaceIds: [],
          scoresAfterMove: { RED: 1, BLUE: 0 },
        },
      ]);
    });
  });

  it("rejects moves on already played edges", async () => {
    await withWsClients(2, async ([red, blue]) => {
      const roomId = await createAndJoin(red, blue, 2, 2);
      red.send({ type: "PLAY_MOVE", payload: { roomId, edgeId: "h:0:0" } });
      await red.receiveType("GAME_STATE");
      await blue.receiveType("GAME_STATE");

      blue.send({ type: "PLAY_MOVE", payload: { roomId, edgeId: "h:0:0" } });

      await expectError(blue, /already played/u);
    });
  });

  it("can finish a remote game and rejects moves after finished", async () => {
    await withWsClients(2, async ([red, blue]) => {
      const roomId = await createAndJoin(red, blue, 1, 1);

      await playAndWait(red, blue, roomId, "h:0:0", red);
      await playAndWait(red, blue, roomId, "h:0:1", blue);
      await playAndWait(red, blue, roomId, "v-edge:0:0", red);
      const finalState = await playAndWait(red, blue, roomId, "v-edge:1:0", blue);

      expect(finalState.status).toBe("FINISHED");
      expect(finalState.winner).toBe("BLUE");

      red.send({ type: "PLAY_MOVE", payload: { roomId, edgeId: "h:0:0" } });
      await expectError(red, /finished/u);
    });
  });

  it("broadcasts PLAYER_DISCONNECTED when possible", async () => {
    await withWsClients(2, async ([red, blue]) => {
      const roomId = await createRoom(red, 2, 2);
      await joinRoom(blue, roomId);

      blue.close();

      const disconnected = await red.receiveType("PLAYER_DISCONNECTED");
      expect(disconnected.payload.player).toBe("BLUE");
    });
  });
});

async function withWsClients(
  count: number,
  run: (clients: TestClient[]) => Promise<void>,
): Promise<void> {
  const app = await buildServer();
  const clients: TestClient[] = [];

  try {
    await app.ready();

    for (let index = 0; index < count; index += 1) {
      clients.push(createTestClient(await app.injectWS("/ws")));
    }

    await run(clients);
  } finally {
    for (const client of clients) {
      client.close();
    }

    await app.close();
  }
}

async function createAndJoin(
  red: TestClient,
  blue: TestClient,
  width: number,
  height: number,
): Promise<string> {
  const roomId = await createRoom(red, width, height);
  await joinRoom(blue, roomId);
  await red.receiveType("PLAYER_CONNECTED");
  await red.receiveType("GAME_STATE");
  return roomId;
}

async function createRoom(red: TestClient, width: number, height: number): Promise<string> {
  red.send({ type: "CREATE_ROOM", payload: { width, height } });
  const created = await red.receiveType("ROOM_CREATED");
  await red.receiveType("PLAYER_CONNECTED");
  await red.receiveType("GAME_STATE");
  return created.payload.roomId;
}

async function joinRoom(blue: TestClient, roomId: string): Promise<void> {
  blue.send({ type: "JOIN_ROOM", payload: { roomId } });
  await blue.receiveType("ROOM_JOINED");
  await blue.receiveType("PLAYER_CONNECTED");
  await blue.receiveType("GAME_STATE");
}

async function playAndWait(
  red: TestClient,
  blue: TestClient,
  roomId: string,
  edgeId: string,
  playerSocket: TestClient,
) {
  playerSocket.send({ type: "PLAY_MOVE", payload: { roomId, edgeId } });
  const redState = await red.receiveType("GAME_STATE");
  await blue.receiveType("GAME_STATE");
  return redState.payload.state;
}

async function expectError(socket: TestClient, pattern: RegExp): Promise<void> {
  const error = await socket.receiveType("ERROR");
  expect(error.payload.message).toMatch(pattern);
}

function createTestClient(socket: WebSocket): TestClient {
  const queue: ServerMessage[] = [];
  const waiters: ((message: ServerMessage) => void)[] = [];

  socket.on("message", (data) => {
    const message = JSON.parse(rawDataToText(data)) as ServerMessage;
    const waiter = waiters.shift();

    if (waiter === undefined) {
      queue.push(message);
      return;
    }

    waiter(message);
  });

  function receiveMessage(): Promise<ServerMessage> {
    const queued = queue.shift();

    if (queued !== undefined) {
      return Promise.resolve(queued);
    }

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("Timed out waiting for WebSocket message."));
      }, 1_000);

      waiters.push((message) => {
        clearTimeout(timer);
        resolve(message);
      });
    });
  }

  async function receiveType<TType extends ServerMessage["type"]>(
    type: TType,
  ): Promise<Extract<ServerMessage, { readonly type: TType }>> {
    for (;;) {
      const message = await receiveMessage();

      if (message.type === type) {
        return message as Extract<ServerMessage, { readonly type: TType }>;
      }
    }
  }

  return {
    socket,
    send(message: unknown) {
      socket.send(JSON.stringify(message));
    },
    sendRaw(message: string) {
      socket.send(message);
    },
    close() {
      socket.terminate();
    },
    receiveType,
  };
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
