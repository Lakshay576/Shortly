# Shortly — Link Infrastructure, Verified

A production-shaped URL shortener and link management platform, built to demonstrate
backend engineering depth — not just CRUD, but caching strategy, async processing,
collision handling, and a genuine trust/safety feature — rather than a Bitly clone
that stops at "shorten and redirect."

## What makes this different from a typical URL shortener project

**Public link verification.** Anyone — no account needed — can paste a short link and
see exactly where it goes, a trust score (HTTPS, domain reputation, community reports),
and flag it if something looks wrong. Most portfolio shorteners stop at "shorten +
redirect + a chart." This one treats trust as a first-class feature, not an afterthought.

## Features

- **URL shortening** — collision-safe short codes (generate-and-retry against a DB
  unique constraint) with optional custom aliases
- **Low-latency redirects** — Redis cache-aside with stampede protection (a short lock
  so a popular link's cache expiry doesn't trigger a thundering herd of DB reads) and
  negative caching (nonexistent codes don't repeatedly hit Postgres)
- **Public trust verification** — HTTPS check, domain reputation, community reporting
  with automatic status escalation (`trusted → caution → malicious`) at report thresholds
- **Async analytics** — clicks are queued (BullMQ) and processed by a separate worker
  process, so redirect latency is never coupled to analytics writes; pre-aggregated
  daily rollups keep dashboard queries fast regardless of raw event volume
- **Auth** — JWT access + refresh tokens, sessions tracked server-side so refresh
  tokens are actually revocable (not just stateless-forever)
- **Link management** — CRUD, per-link analytics (clicks over time, device/browser/OS/
  referrer breakdowns), QR code generation
- **Rate limiting** — Redis-backed, so limits hold correctly across multiple backend
  instances (unlike the default in-memory store)

## Architecture

```
                            ┌─────────────┐
                   ┌───────▶│   Frontend  │  (Next.js, port 3000)
                   │        └─────────────┘
   ┌─────────┐     │
   │  Nginx  │─────┤        ┌─────────────┐
   │ :8080   │     └───────▶│   Backend   │  (Express, port 4000)
   └─────────┘              └──────┬──────┘
                                    │
                        ┌───────────┼───────────┐
                        ▼           ▼           ▼
                  ┌──────────┐ ┌────────┐ ┌───────────┐
                  │ Postgres │ │ Redis  │ │  BullMQ    │
                  │  :5432   │ │ :6379  │ │  Queue     │
                  └──────────┘ └────────┘ └─────┬──────┘
                                                 ▼
                                          ┌─────────────┐
                                          │   Worker    │  (separate process,
                                          │  (analytics)│   consumes click events)
                                          └─────────────┘
```

**The redirect hot path** (what happens when someone clicks a short link):
`GET /:code` → check Redis → cache hit: redirect immediately + queue a click
event (fire-and-forget) → cache miss: query Postgres, populate Redis, then redirect.
Analytics never sits in this path — the worker processes click events on its own
schedule, completely decoupled from what the end user is waiting on.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Backend | Node.js + Express + TypeScript | |
| Database | PostgreSQL, raw `pg` driver (no ORM) | Direct control over query plans, indexes, and transactions — a deliberate choice to demonstrate SQL fluency over tooling fluency |
| Cache | Redis (ioredis) | Cache-aside for redirects, distributed rate limiting, BullMQ's backing store |
| Queue | BullMQ | Decouples analytics writes from the redirect request |
| Auth | JWT (jsonwebtoken) + bcrypt | Access + refresh tokens, refresh tokens tracked in a `sessions` table for real revocation |
| Frontend | Next.js (App Router) + TypeScript + Tailwind v4 | |
| Charts | Recharts | Clicks-over-time visualization |
| Containerization | Docker + Docker Compose + Nginx | One-command full-stack startup |

## Key design decisions (and the problems they solve)

- **UUID primary keys, not auto-increment.** Short codes are generated as random
  base62 strings with retry-on-collision (backed by a DB unique constraint), rather
  than encoding a sequential ID. At 7 characters (62⁷ ≈ 3.5 trillion combinations),
  collision odds stay negligible even at large scale, and this avoids exposing
  creation order via the ID.
- **Cache stampede protection.** When a popular link's Redis entry expires, a
  short-lived lock ensures only one request repopulates the cache from Postgres —
  everyone else gets a direct (uncached) read instead of every concurrent request
  hitting the database at once.
- **Negative caching.** Lookups for nonexistent short codes are cached too (short
  TTL), so bots/scanners probing random codes don't repeatedly hit Postgres.
- **Analytics is fully async.** The redirect response never waits on a database write
  for click tracking — click events are queued and a separate worker process handles
  the actual `INSERT` and rollup aggregation.
- **Pre-aggregated daily rollups.** The analytics dashboard reads from a
  `click_rollups_daily` table (upserted by the worker per event) instead of scanning/
  aggregating the raw `clicks` table — keeps dashboard queries fast independent of
  total click volume.
- **Domain + port scoping.** Short links are scoped to `(domain, short_code)`, which
  is what makes multi-domain support possible later — but it also means the exact
  host (`localhost:4000` vs `localhost` vs a real domain) has to be consistent between
  creation and redirect. `req.get('host')` (not `req.hostname`, which silently drops
  the port) is used everywhere this matters.
- **Protocol-aware URLs, not environment-based.** Short URLs are built using the
  actual request's protocol (`req.protocol`, which correctly reflects
  `X-Forwarded-Proto` since `trust proxy` is set) rather than branching on
  `NODE_ENV` — correct automatically in both local HTTP dev and production HTTPS
  behind Nginx, with no environment-specific code.

## Project structure

```
├── backend/
│   ├── src/
│   │   ├── config/        # env, db pool, redis clients, migration runner
│   │   ├── controllers/   # HTTP layer
│   │   ├── services/      # business logic
│   │   ├── repositories/  # raw SQL, DB access
│   │   ├── middleware/    # auth, rate limiting, error handling, validation
│   │   ├── routes/
│   │   ├── jobs/          # BullMQ queue producer + worker
│   │   ├── types/
│   │   └── utils/
│   ├── migrations/        # numbered SQL files, applied in order
│   └── Dockerfile
├── frontend/
│   ├── app/                # Next.js App Router pages
│   ├── components/
│   ├── lib/                 # API client, auth context
│   └── Dockerfile
├── nginx/
│   └── nginx.conf          # reverse proxy: routes app pages vs short-code redirects
├── docker-compose.yml       # full stack: postgres, redis, backend, worker, frontend, nginx
└── .github/workflows/ci.yml # type-check, lint, build, Docker build validation
```

## Getting started

### Option A — Docker Compose (fastest, runs everything)

```bash
cp .env.docker.example .env
# edit .env: set a real POSTGRES_PASSWORD and JWT secrets

docker compose up -d --build
```

Everything is now at **http://localhost:8080**.

```bash
docker compose ps              # check all services are healthy
docker compose logs -f backend # tail logs for any service
docker compose down            # stop (data persists in the postgres volume)
```

### Option B — Local development (hot reload, more control)

Requires Postgres + Redis running somewhere reachable (the included
`docker-compose.dev.yml` spins up just those two):

```bash
docker compose -f docker-compose.dev.yml up -d
```

**Backend:**
```bash
cd backend
npm install
cp .env.example .env   # fill in DATABASE_URL, REDIS_URL, JWT secrets
npm run migrate
npm run dev             # API on :4000
```

In a second terminal, the analytics worker:
```bash
npm run worker
```

**Frontend:**
```bash
cd frontend
npm install
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:4000
npm run dev              # UI on :3000
```

## API reference

All endpoints prefixed with the backend's base URL. Auth-protected routes require
`Authorization: Bearer <accessToken>`.

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create an account |
| POST | `/api/auth/login` | — | Get access + refresh tokens |
| POST | `/api/auth/refresh` | — | Exchange a refresh token for a new access token |
| POST | `/api/auth/logout` | — | Revoke a refresh token |
| POST | `/api/urls` | Optional | Create a short link (anonymous or authenticated) |
| GET | `/api/urls/mine` | Required | List your links |
| GET | `/api/urls/:id` | Required | Get a single link |
| PATCH | `/api/urls/:id` | Required | Update title/expiry/campaign/active status |
| DELETE | `/api/urls/:id` | Required | Delete a link |
| GET | `/api/urls/:id/analytics` | Required | Clicks-by-day + device/browser/OS/referrer breakdowns |
| GET | `/api/urls/:id/qrcode` | — | PNG QR code for the link |
| GET | `/:code` | — | **Redirect** — the hot path |
| GET | `/api/verify/:code` | — | Public trust check (no account needed) |
| POST | `/api/verify/:code/report` | — | Report a link as suspicious |
| GET | `/health` | — | Liveness/readiness check (DB + Redis) |

## Environment variables

See `backend/.env.example` and `frontend/.env.local` — the important ones:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `REDIS_URL` | Redis connection string |
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | Must be long, random, and different from each other |
| `BASE_DOMAIN` | Fallback domain for short links when none is inferred from the request |
| `NEXT_PUBLIC_API_URL` (frontend) | Where the browser reaches the backend API |

## CI

GitHub Actions (`.github/workflows/ci.yml`) runs on every push/PR to `main`:
type-checking and building both backend and frontend, plus validating that both
Docker images actually build successfully.

## Roadmap / not yet built

- Custom domain support with DNS verification
- Link expiration background sweep (currently checked inline at redirect time)
- Password-protected links
- Webhook notifications on click events
- Public API key tier (separate from dashboard JWT auth)