# Development Prompt 13 — PostgreSQL, PostGIS, Redis & Batch 01–02 Migrations (`TASK-007`)

## 1. Role
Act as a Senior PostgreSQL/PostGIS Database Engineer & NestJS Security Architect.

## 2. Project Context
EXTROLY relies on PostgreSQL + PostGIS as its single source of truth (`GEOGRAPHY(Point, 4326)` + `GIST`) paired with Redis (`ioredis`) strictly for TTL-bound rate limits, OTPs, and JWT denylisting (`auth:revoked:jti:*`).

## 3. Documents to Read First
- `docs/technical/TRD.md` (§7, §8, §9.3, §19 ADR-004)
- `docs/technical/BACKEND_SCHEMA_API.md` (§3 Conventions, §4.2–4.3 Tables 1–7 & 8, §9 Redis, §17 Migrations)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-007`, §10 Migration Sequence)

## 4. Objective
Configure `DatabaseModule` + SQL migration tooling (excluding PostGIS internal catalog tables), connect Redis (`RedisModule`), implement base `JwtAuthGuard` / `@Public()` / `RolesGuard` / Redis `RateLimitGuard`, and execute **Batch 01 & 02** migrations (`8` tables + `pgcrypto` + `postgis`).

## 5. Exact Scope
- **ORM / Migration Setup (`ADR-004`):** Inspect whether `TRD ADR-004` confirms Drizzle ORM or Prisma + raw SQL; configure **explicit forward-only timestamped SQL migrations** (`0001_extensions_ref.sql`, `0002_identity_media.sql`), strictly banning ORM `synchronize: true` and excluding `spatial_ref_sys` / `geometry_columns` / `geography_columns`.
- **Batch 01 (`0001_extensions_ref.sql`):** Enable `pgcrypto`, `postgis`; create `neighborhoods` (`centroid GEOGRAPHY(Point, 4326)` + `GIST`), `activity_categories`, `interests`.
- **Batch 02 (`0002_identity_media.sql`):** Create `users` (`LOWER(email)` unique active partial index, DPDP `dob_date`, `hard_purge_at`), `user_sessions` (`refresh_token_hash`, `token_family_id`), `media_assets` (`<= 5 MB` check, `exif_stripped`), `user_profiles` (`discovery_radius_km`, `lifetime_joins_count`, `late_cancel_count_30d`), `user_interests`.
- **Redis & Core Guards:** `RedisModule` wrapper, sliding-window atomic rate limiter utility (`RateLimitGuard` emitting `429` + `Retry-After`), global `JwtAuthGuard` (verifying JWT + checking Redis `auth:revoked:jti:{jti}` + active `users.status`), `@Public()`, `@CurrentUser()`, and `RolesGuard`.

## 6. Existing Files to Inspect
Inspect `apps/api/src/`, `config/env.config.ts`, `BACKEND_SCHEMA_API.md §4.2–4.4`, and confirm `TRD ADR-004` choice before picking Drizzle vs Prisma packages.

## 7. Files Expected to Create or Modify
- `apps/api/src/infrastructure/database/database.module.ts`, migration runner script
- `apps/api/src/infrastructure/redis/redis.module.ts`, `redis.service.ts`
- `apps/api/src/common/guards/jwt-auth.guard.ts`, `roles.guard.ts`, `rate-limit.guard.ts`
- `apps/api/src/common/decorators/public.decorator.ts`, `roles.decorator.ts`, `current-user.decorator.ts`, `rate-limit.decorator.ts`
- `apps/api/migrations/0001_extensions_ref.sql`
- `apps/api/migrations/0002_identity_media.sql`
- `apps/api/test/integration/db-redis-foundation.spec.ts`

## 8. Implementation Requirements
- Update `/api/v1/health` (liveness/readiness check) cleanly to report Postgres + PostGIS + Redis health safely (`no secret URL leaked`).
- Ensure `JwtAuthGuard` handles `auth:revoked:jti:*` fail-safe checks without crashing on Redis transient errors.
- Strictly use `100%` parameterized queries everywhere (`$1, $2`).

## 9. UI/UX Reference Requirements
None.

## 10. API and Database Requirements
Follow **exact** column types, `CHECK` constraints, `UNIQUE` partial indexes, and `CASCADE/RESTRICT` rules in `BACKEND_SCHEMA_API §4.2–4.4` (`Tables 1–8`).

## 11. Validation Rules
Verify `CHECK` constraints enforce `radius IN (2, 5, 10, 20)`, `byte_size BETWEEN 1 AND 5242880`, and `char_length(trim(display_name)) >= 2`.

## 12. Error Handling
Handle Postgres duplicate violation (`23505`) and foreign key errors (`23503`) cleanly via repository error helpers; `RateLimitGuard` returns standard `ApiErrorResponse` `429` + `Retry-After` header.

## 13. Testing Requirements
- Integration tests against a **real local PostgreSQL + PostGIS database & Redis** (no SQLite/in-memory DB stubs!):
  - Run migrations `0001` + `0002` cleanly on fresh DB.
  - Test `ST_Distance` query on `neighborhoods.centroid` + verify `GIST` usage.
  - Test `RateLimitGuard` blocking after threshold & resetting cleanly on TTL.
  - Test `JwtAuthGuard` blocking revoked `jti` from Redis.

## 14. Acceptance Criteria
1. Fresh Postgres+PostGIS schema applies `0001` & `0002` cleanly with zero manual tweaks.
2. `8` tables + spatial `GIST` index present; PostGIS system tables untouched.
3. Guards & Redis sliding limiter pass integration assertions.

## 15. Definition of Done
Integration tests pass against real PG+PostGIS & Redis, `tsc --noEmit` passes; update `TASK-007` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT use `synchronize: true` auto-DDL.
- Do NOT mock PostGIS with SQLite.
- Do NOT write Dockerfiles/cloud infra configs.

## 17. Completion Report
Report ORM/migration setup used (`ADR-004`), created SQL migrations, verified DB constraints, and integration test run results.
