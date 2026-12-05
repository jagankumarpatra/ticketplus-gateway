# TicketPlus Gateway

The package and CI workflow are development scaffolds. Their checks validate the scaffold; the service functionality is still to be implemented.

Public REST edge service. It will verify Bearer JWTs, apply IP/user rate limits, add `X-User-Id` and `X-Internal-Service-Token`, then route only to the booking and serverless services.

## Environment

`JWT_SECRET`, `INTERNAL_SERVICE_TOKEN`, `BOOKING_SERVICE_URL`, `SERVERLESS_OPS_URL`, `CORS_ORIGINS`, `PORT`
