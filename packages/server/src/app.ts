import websocket from "@fastify/websocket";
import { createGame } from "@edgies/core";
import Fastify, { type FastifyInstance } from "fastify";

export async function buildServer(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: true,
  });

  await app.register(websocket);

  app.get("/health", () => {
    return {
      ok: true,
      service: "@edgies/server",
    };
  });

  app.get("/ws", { websocket: true }, (connection) => {
    connection.send(
      JSON.stringify({
        type: "server.ready",
        game: createGame(2, 2),
      }),
    );
  });

  return app;
}
