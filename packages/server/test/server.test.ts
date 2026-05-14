import { describe, expect, it } from "vitest";

import { buildServer } from "../src/app";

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
});
