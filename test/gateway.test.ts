import { createServer, type Server } from "node:http";
import jwt from "jsonwebtoken";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

const secret = "gateway-test-secret-32-characters-long", userId = "0123456789abcdef01234567";
let upstream: Server, gateway: Server, upstreamUrl: string, gatewayUrl: string;
function listen(server: Server): Promise<string> { return new Promise((resolve) => server.listen(0, "127.0.0.1", () => {
  const address = server.address(); if (!address || typeof address === "string") throw new Error("No address"); resolve(`http://127.0.0.1:${address.port}`);
})); }
describe("gateway", () => {
  beforeAll(async () => {
    upstream = createServer((req, res) => {
      if (req.url === "/health") { res.writeHead(200).end(); return; }
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ path: req.url, userId: req.headers["x-user-id"], internalToken: req.headers["x-internal-service-token"] }));
    });
    upstreamUrl = await listen(upstream);
    gateway = createServer(createApp({ jwtSecret: secret, internalToken: "trusted-token", bookingUrl: upstreamUrl, realtimeUrl: upstreamUrl, opsUrl: upstreamUrl, corsOrigins: ["https://allowed.test"] }));
    gatewayUrl = await listen(gateway);
  });
  afterAll(async () => { await Promise.all([new Promise<void>((resolve) => gateway.close(() => resolve())), new Promise<void>((resolve) => upstream.close(() => resolve()))]); });
  it("rejects missing and invalid bearer tokens", async () => {
    expect((await fetch(`${gatewayUrl}/api/bookings/me`)).status).toBe(401);
    expect((await fetch(`${gatewayUrl}/api/bookings/me`, { headers: { authorization: "Bearer bad" } })).status).toBe(401);
  });
  it("forwards only trusted identity and preserves the path", async () => {
    const token = jwt.sign({ role: "USER" }, secret, { subject: userId, algorithm: "HS256" });
    const response = await fetch(`${gatewayUrl}/api/bookings/me`, { headers: { authorization: `Bearer ${token}`, "x-user-id": "forged", "x-internal-service-token": "forged" } });
    expect(await response.json()).toEqual({ path: "/api/bookings/me", userId, internalToken: "trusted-token" });
  });
  it("allows public event reads and fans out health checks", async () => {
    expect((await fetch(`${gatewayUrl}/api/events`)).status).toBe(200);
    expect(await (await fetch(`${gatewayUrl}/health`)).json()).toEqual({ ok: true, booking: true, realtime: true });
  });
  it("requires authentication and limits support submissions per customer", async () => {
    expect((await fetch(`${gatewayUrl}/api/support`, { method: "POST" })).status).toBe(401);
    const token = jwt.sign({ role: "USER" }, secret, { subject: userId, algorithm: "HS256" });
    for (let index = 0; index < 3; index++) {
      const response = await fetch(`${gatewayUrl}/api/support`, { method: "POST", headers: { authorization: `Bearer ${token}`, "x-internal-service-token": "forged" } });
      expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ internalToken: "trusted-token" });
    }
    expect((await fetch(`${gatewayUrl}/api/support`, { method: "POST", headers: { authorization: `Bearer ${token}` } })).status).toBe(429);
  });
});
