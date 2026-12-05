# TicketPlus Gateway

The gateway validates JWTs on protected routes, strips client-supplied internal headers, applies IP and user limits, routes requests to the booking or serverless service, and checks booking and realtime health.

Public REST edge service. It will verify Bearer JWTs, apply IP/user rate limits, add `X-User-Id` and `X-Internal-Service-Token`, then route only to the booking and serverless services.

## Environment

`JWT_SECRET`, `INTERNAL_SERVICE_TOKEN`, `BOOKING_SERVICE_URL`, `REALTIME_SERVICE_URL`, `SERVERLESS_OPS_URL`, `CORS_ORIGINS`, `PORT`
