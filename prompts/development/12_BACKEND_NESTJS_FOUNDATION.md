# Development Prompt 12 — Backend NestJS Foundation (`TASK-006`)

## 1. Role
Act as a Senior NestJS Backend Architect specializing in modular monolith structure, strict security pipes, observability, and API envelope consistency.

## 2. Project Context
EXTROLY runs on a single modular-monolith **NestJS TypeScript** application organized into `15` encapsulated modules (`TRD §6.2`), exposing REST endpoints at `/api/v1/*`.

## 3. Documents to Read First
- `docs/technical/TRD.md` (§6 Backend Architecture, §10 API Architecture, §14 Security, §18 Standards)
- `docs/technical/BACKEND_SCHEMA_API.md` (§2, §10 REST API Conventions, §16 Security)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-006`)

## 4. Objective
Scaffold `apps/api` NestJS modular monolith with fail-fast environment config validation, Pino JSON logger redacting PII/coordinates, `X-Request-Id` correlation middleware, global strict `ValidationPipe` + HTML sanitizer, standardized REST success/error envelopes, and `/api/v1/health`.

## 5. Exact Scope
- Initialize `apps/api` (`@nestjs/platform-express` + TypeScript `strict: true`).
- `ConfigModule`: fail-fast Zod validation of `apps/api/.env` at boot (`PORT`, `DATABASE_URL`, `REDIS_URL`, `JWT_*`, `R2_*`, `EMAIL_*`).
- `LoggerModule`: structured JSON (`nestjs-pino`) automatically redacting `req.headers.authorization`, `*.password`, `*.currentPassword`, `*.newPassword`, `*.token`, `*.refreshToken`, `*.otp`, `*.email`, `*.dob`, `*.lat`, `*.lng`.
- `RequestIdMiddleware`: reads or generates UUID `X-Request-Id`, binds cleanly to request & response header.
- Global `ValidationPipe`: `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true` + plain-text string trimmer/sanitizer stripping HTML tags & control characters.
- Global `TransformInterceptor` (`success: true`, `data`, `meta: { requestId, ... }`) + Global `HttpExceptionFilter` (`success: false`, `error: { code, message, details, requestId, timestamp }`) + custom `DomainException` base class.
- Stub module folders matching `TRD §6.2` (`auth`, `users`, `profiles`, `interests`, `activities`, `discovery`, `locations`, `connections`, `messaging`, `communities`, `notifications`, `media`, `safety`, `moderation`, `admin`) plus live `GET /api/v1/health`.

## 6. Existing Files to Inspect
Inspect `package.json`, `tsconfig.base.json`, `packages/contracts/`, and `apps/api/.env.example`.

## 7. Files Expected to Create or Modify
- `apps/api/package.json` & `tsconfig.json`
- `apps/api/src/main.ts`, `app.module.ts`
- `apps/api/src/config/env.config.ts`
- `apps/api/src/common/middleware/request-id.middleware.ts`
- `apps/api/src/common/interceptors/transform.interceptor.ts`
- `apps/api/src/common/filters/http-exception.filter.ts`
- `apps/api/src/common/pipes/sanitize-text.transform.ts`
- `apps/api/src/common/exceptions/domain.exception.ts`
- `apps/api/src/modules/health/*` + empty domain module stubs
- `apps/api/test/foundation.e2e-spec.ts`

## 8. Implementation Requirements
- Global URI prefix `api/v1` applied uniformly cleanly.
- Import `ApiSuccessResponse`, `ApiErrorResponse`, and error code constants directly from `@extroly/contracts` (`packages/contracts`).
- Production error mode suppresses internal stack traces & SQL details completely.

## 9. UI/UX Reference Requirements
None.

## 10. API and Database Requirements
- `GET /api/v1/health` returns `{ status: 'ok', service: 'extroly-api', timestamp }` wrapped inside canonical `{ success: true, data, meta: { requestId } }`.

## 11. Validation Rules
- Any extra unknown JSON body key fails with `400 Bad Request` structured `details[]`.
- Unsanitized `<script>` tags stripped cleanly at transform boundary.

## 12. Error Handling
Map `BadRequestException`, `UnauthorizedException`, `ForbiddenException`, `Throttler/RateLimit`, `DomainException`, and unexpected `500` errors uniformly through `HttpExceptionFilter`.

## 13. Testing Requirements
- Jest + `Supertest` E2E tests checking: `/api/v1/health` envelope + `X-Request-Id` header, `forbidNonWhitelisted` `400` field details, stack trace redaction on `500`, boot crash on missing `DATABASE_URL` env, and Pino log PII redaction verification.

## 14. Acceptance Criteria
1. Server boots cleanly and answers `GET /api/v1/health`.
2. Unexpected JSON fields rejected `400`; `DomainException` formats matching `BACKEND_SCHEMA_API §10`.
3. Redaction unit test confirms sensitive fields never serialize plaintext in logs.

## 15. Definition of Done
Strict TS build, lint, unit & Supertest specs green; update `TASK-006` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement DB tables/migrations yet (`TASK-007`).
- Do NOT write Dockerfiles, Kubernetes, or deployment YAML.

## 17. Completion Report
Report created module skeleton, envelope/filter behavior, env validation rules, and Supertest verification results.
