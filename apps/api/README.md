# @extroly/api

NestJS 12 modular monolith serving the EXTROLY REST API under `/api/v1` (TRD §6, ADR-001).

## Local PostgreSQL + PostGIS and Redis

The API and its integration tests need PostgreSQL with PostGIS and Redis. With Docker Desktop
running, start them once (data persists in the `extroly-pgdata` volume):

```bash
docker run -d --name extroly-postgis -p 5432:5432 \
  -e POSTGRES_USER=extroly -e POSTGRES_PASSWORD=extroly_dev_pass -e POSTGRES_DB=extroly_dev \
  -v extroly-pgdata:/var/lib/postgresql postgis/postgis:18-3.6
docker run -d --name extroly-redis -p 6379:6379 redis:8-alpine

# Integration tests use their own database and drop its schema on every run.
docker exec extroly-postgis psql -U extroly -d extroly_dev -c "CREATE DATABASE extroly_test"
```

Later sessions only need `docker start extroly-postgis extroly-redis`. These containers are
for local development only. The root `render.yaml` defines the Render API service; see
`docs/RENDER_DEPLOYMENT.md` for its production dependencies and environment setup.

## Run locally

```bash
cp .env.example .env        # then edit values; .env is gitignored
npm run db:migrate          # build, then apply pending SQL migrations to DATABASE_URL
npm run db:seed             # optional: synthetic Pune data (safe to re-run; refuses production)
npm start                   # node dist/main.js
curl http://localhost:3000/api/v1/health         # liveness: process is up
curl http://localhost:3000/api/v1/health/ready   # readiness: PostgreSQL, PostGIS, Redis
```

The server validates every environment variable at boot (`src/config/env.config.ts`) and exits
with code 1, listing the variable names that are missing or invalid (never their values).
Variables already set in your shell take precedence over `.env`.

Paid bookings are disabled by default with `PAID_BOOKINGS_ENABLED=false`. Keep this off until
pending-seat reservations, late-payment reconciliation, and native checkout support are complete.
Refunds use Razorpay and payouts require an admin-verified UPI destination plus a real transfer UTR.
Razorpay live use also requires the key ID, key secret, and separate webhook secret.

## Commands

| Command                    | What it does                                                                      |
| :------------------------- | :-------------------------------------------------------------------------------- |
| `npm run build`            | Build contracts, then compile `src/` to `dist/`                                   |
| `npm start`                | Start the compiled server                                                         |
| `npm run db:migrate`       | Build, then apply pending migrations from `migrations/`                           |
| `npm run db:seed`          | Build, then upsert the synthetic Pune dataset (development only)                  |
| `npm run typecheck`        | Build contracts, then type-check `src/` and `test/`                               |
| `npm run lint`             | ESLint on `src/` and `test/`                                                      |
| `npm test`                 | `test:unit`, then `test:integration`                                              |
| `npm run test:unit`        | Unit + Supertest e2e suites (no database needed)                                  |
| `npm run test:integration` | `test/integration/*.int-spec.ts` against real PostGIS + Redis, one file at a time |

Integration tests connect to `TEST_DATABASE_URL` (default
`postgresql://extroly:extroly_dev_pass@localhost:5432/extroly_test`) and `TEST_REDIS_URL`
(default `redis://localhost:6379`). They refuse to run against a database whose name does
not end in `_test`, and only delete Redis keys under `extroly:test:`.

## Database

- **Migrations** are hand-written, forward-only SQL files in `migrations/`, named
  `NNNN_snake_case.sql` (ADR-004). The runner records a checksum per file in
  `schema_migrations` and refuses to run if an applied file was edited or removed: add a new
  migration instead. Never reference PostGIS catalogs (`spatial_ref_sys`, ...) in migrations.
- **Queries** use Drizzle (`DatabaseService.db`) with table definitions in
  `src/infrastructure/database/schema/`. They mirror the SQL only; an integration test fails
  if they drift. Always use parameterized queries (Drizzle builders or `sql` templates).
- **Spatial:** write points with `geographyPoint(lat, lng)` (PostGIS takes longitude first);
  read coordinates with `ST_Y(col::geometry)` / `ST_X(col::geometry)`.
- **Errors:** wrap writes with `translatePgError()` to turn duplicate-key (`23505`) and
  foreign-key (`23503`) failures into `DomainException`s without leaking row values.
- **Append-only tables:** `moderation_actions` and `admin_audit_logs` reject UPDATE and DELETE
  (triggers), and `reports.evidence_snapshot` cannot change after insert.

## Seed data

`npm run db:seed` loads fictional Pune data from
`src/infrastructure/database/seeds/pune-seed-data.ts`: 12 neighborhoods, 8 categories,
12 interests, 10 users, 5 communities, 13 activities across every lifecycle state, chats,
connections, notifications, and 2 reports. All accounts use `@extroly.local` emails and the
development-only password `DevSeedPass!26`. IDs are deterministic, so re-running updates the
same rows (refreshing relative dates) instead of adding new ones; it never overwrites a seed
user's password hash or notification preferences. The seed checks that every migration is
applied first and refuses to run with `NODE_ENV=production`.

## Auth endpoints (`/api/v1/auth`)

`register`, `verify-otp`, `resend-otp`, `login`, `refresh`, `logout`, `forgot-password`,
`reset-password`, `change-password`, and `GET me`, per BACKEND_SCHEMA_API §11.1. Response
types live in `@extroly/contracts` (`auth.types.ts`).

- **Local sign-up:** with `EMAIL_PROVIDER=console` the 6-digit code is printed in the server
  log as `[DEV EMAIL] VERIFY_EMAIL code for ma***@example.in: 123456`. Production rejects the
  console provider at boot; set `EMAIL_PROVIDER=resend` and `EMAIL_API_KEY` there.
- **18+ gate:** checked in IST before anything is written; under-18 gets `422 AGE_UNDER_18`.
- **OTPs** live only in Redis (HMAC of the code, 10-minute TTL, 60-second resend cooldown,
  5 attempts). If Redis is down, OTP endpoints return `503`; verification is never skipped.
- **Sessions:** a login is a token family in `user_sessions`. Each refresh rotates the
  refresh token; replaying an already-rotated token revokes the whole family
  (`401 TOKEN_REUSE_DETECTED`). Logout revokes the family; password reset revokes all
  families; password change revokes all but the current one.
- **No account enumeration:** `forgot-password` and `resend-otp` answer the same way for
  unknown emails, and login runs a dummy Argon2 verify when no account matches.

## Auth and access control

- **Every route requires a bearer access token** unless it is marked `@Public()`.
  `JwtAuthGuard` verifies the HS256 JWT (`iss` `extroly-api`, `aud` `extroly-app`, claims
  `sub`, `jti`, `sid`), rejects `jti`s on the Redis denylist, and loads the account from
  PostgreSQL on every request, so bans, suspensions, and role changes apply immediately. If
  Redis is down it checks the token's session family in `user_sessions` instead.
- **Acting user:** take it from `@CurrentUser()`, never from a body or query `userId`.
- **Roles:** `@Roles(['MODERATOR', 'ADMIN'])`; roles are explicit (no implied hierarchy).
- **Rate limits:** `@RateLimit({ scope, limit, windowSec, by?: 'ip' | 'user', failOpen? })`
  applies a Redis sliding window and returns `429 RATE_LIMITED` with `Retry-After`. It fails
  closed (`503`) when Redis is down unless `failOpen: true`. Identifiers are hashed before
  they become Redis keys. `RATE_LIMIT_CLIENT_IP_SOURCE` defaults to `request`, using the
  connection address. Render sets it to `cloudflare`, which uses a valid `CF-Connecting-IP`
  header supplied by Render's Cloudflare edge. Keep this setting only when all public traffic
  reaches the app through Cloudflare; do not enable Express `trust proxy: true` for this purpose.

## Conventions

- **Module format:** the app compiles to CommonJS and loads the ESM-only NestJS 12 packages
  through Node's `require(esm)`. Jest needs Node's `--experimental-vm-modules` flag for that,
  which is why the test scripts run Jest through `node` directly.
- **Validation:** attach a Zod schema (usually from `@extroly/contracts`) to the parameter:
  `@Body({ schema: VerifyOtpSchema }) body: VerifyOtpInput`. The global `SchemaValidationPipe`
  rejects unknown fields and returns `400 VALIDATION_ERROR` with `details[]`. Parameters
  without a schema are not validated, so every body, query, and param DTO needs one.
- **Sanitizing:** a global pipe strips HTML tags and control characters from every string in
  body, query, and params before validation. Password fields are left untouched.
- **Errors:** throw `DomainException(ERROR_CODES.X, message)` for expected business errors.
  The HTTP status comes from `ERROR_HTTP_STATUS` in contracts. Unexpected errors return a
  generic `500 INTERNAL_ERROR` and are logged with their stack.
- **Responses:** return plain data from controllers; `TransformInterceptor` wraps it as
  `{ success: true, data, meta: { requestId } }`.
- **Logging:** JSON via `nestjs-pino`. Sensitive keys (`password`, `token`, `otp`, `email`,
  `dob`, `lat`, `lng`, ...) are redacted at any depth, and query strings are dropped from
  request logs.
