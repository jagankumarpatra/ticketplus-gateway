import "dotenv/config";
import { createApp } from "./app.js";

function required(name: string) { const value = process.env[name]; if (!value) throw new Error(`${name} is required`); return value; }
const app = createApp({ jwtSecret: required("JWT_SECRET"), internalToken: required("INTERNAL_SERVICE_TOKEN"),
  bookingUrl: required("BOOKING_SERVICE_URL"), realtimeUrl: required("REALTIME_SERVICE_URL"), opsUrl: required("SERVERLESS_OPS_URL"),
  corsOrigins: required("CORS_ORIGINS").split(",").map((origin) => origin.trim()).filter(Boolean) });
app.listen(Number(process.env.PORT ?? 4000), () => console.info("gateway listening"));
