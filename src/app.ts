import express from "express";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { createProxyMiddleware } from "http-proxy-middleware";
import jwt from "jsonwebtoken";

export type GatewayConfig = { jwtSecret: string; internalToken: string; bookingUrl: string; realtimeUrl: string; opsUrl: string; corsOrigins: string[] };
export function createApp(config: GatewayConfig) {
  const app = express();
  app.set("trust proxy", 1);
  app.use(cors({ origin: config.corsOrigins }));
  app.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: "draft-7", legacyHeaders: false }));
  const userLimiter = rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: "draft-7", legacyHeaders: false,
    keyGenerator: (_req, res) => String(res.locals.userId) });
  const supportLimiter = rateLimit({ windowMs: 900_000, limit: 3, standardHeaders: "draft-7", legacyHeaders: false,
    keyGenerator: (_req, res) => String(res.locals.userId) });
  app.get("/health", async (_req, res) => {
    const targets = [config.bookingUrl, config.realtimeUrl];
    const results = await Promise.all(targets.map(async (target) => {
      try { return (await fetch(new URL("/health", target), { signal: AbortSignal.timeout(5000) })).ok; } catch { return false; }
    }));
    res.status(results.every(Boolean) ? 200 : 503).json({ ok: results.every(Boolean), booking: results[0], realtime: results[1] });
  });
  app.use("/api", (req, res, next) => {
    delete req.headers["x-user-id"];
    delete req.headers["x-internal-service-token"];
    const publicRoute = /^\/auth\/(register|login|guest|google)$/.test(req.path) ||
      /^\/webhooks\/razorpay\/(test|live)$/.test(req.path) || req.path === "/cron/sweeper" ||
      (req.method === "GET" && (req.path === "/events" || /^\/events\/[a-fA-F0-9]{24}\/seats$/.test(req.path)));
    if (publicRoute) { next(); return; }
    const header = req.header("authorization");
    if (!header?.startsWith("Bearer ")) { res.status(401).json({ code: "UNAUTHORIZED", message: "Bearer token required" }); return; }
    try {
      const payload = jwt.verify(header.slice(7), config.jwtSecret, { algorithms: ["HS256"] });
      if (typeof payload === "string" || !payload.sub || !/^[a-fA-F0-9]{24}$/.test(payload.sub)) throw new Error("Invalid subject");
      res.locals.userId = payload.sub;
      userLimiter(req, res, next);
    } catch { res.status(401).json({ code: "UNAUTHORIZED", message: "Invalid or expired token" }); }
  });
  const proxy = (target: string) => createProxyMiddleware({ target, changeOrigin: true, proxyTimeout: 15_000,
    on: { proxyReq: (outgoing, _req, res) => {
      outgoing.removeHeader("x-user-id"); outgoing.removeHeader("x-internal-service-token");
      outgoing.setHeader("x-internal-service-token", config.internalToken);
      const userId = (res as express.Response).locals.userId;
      if (userId) outgoing.setHeader("x-user-id", userId);
    } },
  });
  const ops = proxy(config.opsUrl), booking = proxy(config.bookingUrl);
  app.use((req, res, next) => {
    if (!req.path.startsWith("/api/")) { res.status(404).json({ code: "NOT_FOUND", message: "Not found" }); return; }
    if (req.path === "/api/support") { supportLimiter(req, res, () => ops(req, res, next)); return; }
    if (/^\/api\/(payments|webhooks|ai|cron)(\/|$)/.test(req.path) || /^\/api\/bookings\/[a-fA-F0-9]{24}\/receipt\.pdf$/.test(req.path)) ops(req, res, next);
    else booking(req, res, next);
  });
  return app;
}
