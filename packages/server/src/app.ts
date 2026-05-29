import websocket from "@fastify/websocket";
import Fastify, { type FastifyInstance, type FastifyRequest } from "fastify";
import type WebSocket from "ws";

import { createRoomManager } from "./rooms.js";

const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:5173"];

export async function buildServer(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: true,
  });
  const roomManager = createRoomManager();
  const allowedOrigins = allowedOriginsFromEnvironment();

  await app.register(websocket);

  app.addHook("onRequest", (request, reply, done) => {
    const origin = request.headers.origin;

    if (origin !== undefined && isAllowedOrigin(origin, allowedOrigins)) {
      reply.header("Access-Control-Allow-Origin", origin);
      reply.header("Vary", "Origin");
      reply.header("Access-Control-Allow-Methods", "GET, OPTIONS");
      reply.header("Access-Control-Allow-Headers", "Content-Type");
    }

    done();
  });

  app.options("*", (_request, reply) => {
    reply.status(204).send();
  });

  app.get("/health", () => {
    return {
      status: "ok",
    };
  });

  app.get("/ws", { websocket: true }, (connection, request) => {
    if (!isAllowedWebSocketOrigin(request, allowedOrigins)) {
      closeWithPolicyViolation(connection, "Origin is not allowed.");
      return;
    }

    roomManager.handleConnection(connection);
  });

  return app;
}

function allowedOriginsFromEnvironment(): readonly string[] {
  const configuredOrigins = process.env.CORS_ORIGIN?.split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (configuredOrigins === undefined || configuredOrigins.length === 0) {
    return DEFAULT_ALLOWED_ORIGINS;
  }

  return [...new Set([...configuredOrigins, ...DEFAULT_ALLOWED_ORIGINS])];
}

function isAllowedWebSocketOrigin(
  request: FastifyRequest,
  allowedOrigins: readonly string[],
): boolean {
  const origin = request.headers.origin;

  return origin === undefined || isAllowedOrigin(origin, allowedOrigins);
}

function isAllowedOrigin(origin: string, allowedOrigins: readonly string[]): boolean {
  return allowedOrigins.includes(origin);
}

function closeWithPolicyViolation(socket: WebSocket, reason: string): void {
  socket.close(1008, reason);
}
