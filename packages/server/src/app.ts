import websocket from "@fastify/websocket";
import Fastify, { type FastifyInstance } from "fastify";

import { createRoomManager } from "./rooms.js";

export async function buildServer(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: true,
  });
  const roomManager = createRoomManager();

  await app.register(websocket);

  app.get("/health", () => {
    return {
      ok: true,
      service: "@edgies/server",
    };
  });

  app.get("/ws", { websocket: true }, (connection) => {
    roomManager.handleConnection(connection);
  });

  return app;
}
