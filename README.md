# TicketPlus Gateway

**[Open the live TicketPlus app ↗](https://ticketplus-serverless-ops-fh7d.vercel.app/)**

### A single front door for trusted service requests

The gateway is the public REST edge: it authenticates protected requests, applies rate limits and forwards traffic to the service responsible for the job.

```mermaid
flowchart LR
    C[Browser] --> G[Gateway]
    G --> V[JWT verification and rate limits]
    V -->|Event, booking, ticket APIs| B[Booking service]
    V -->|Payments and AI| O[Serverless ops]
    G -. health .-> R[Realtime service]
```

| Boundary | Gateway responsibility |
| --- | --- |
| Identity | Verify bearer JWTs on protected routes. |
| Trust | Strip client-supplied internal headers before forwarding trusted identity and service credentials. |
| Traffic | Apply IP and user limits and route to booking or serverless operations. |
| Visibility | Check booking and realtime health. |

Socket.IO connections go from the browser to the realtime service; they do not pass through this REST gateway. Health checks alone do not establish end-to-end application correctness.

## Run and configure

Set `JWT_SECRET`, `INTERNAL_SERVICE_TOKEN`, `BOOKING_SERVICE_URL`, `REALTIME_SERVICE_URL`, `SERVERLESS_OPS_URL`, `CORS_ORIGINS` and `PORT` as described in `.env.example`. Keep secrets outside Git.

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Use Node 22 and the pinned pnpm version. CI checks the repository; cloud deployment configuration is covered by the shared deployment guide.

---
[TicketPlus architecture & repositories](https://github.com/jagankumarpatra/TicketPlus) · [Master specification (PDF)](https://github.com/jagankumarpatra/TicketPlus/blob/main/docs/TicketPlus_Project1_Master_Specification_v4.pdf) · [Deployment guide](https://github.com/jagankumarpatra/ticketplus-web/blob/main/docs/deployment.md)
