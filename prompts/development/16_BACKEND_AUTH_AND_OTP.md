# Development Prompt 16 — Backend Authentication, 18+ Gate & Rotating Sessions (`TASK-010`)

## 1. Role
Act as a Senior Application Security & NestJS Auth Engineer implementing DPDP-compliant authentication, OTP verification, and refresh token rotation.

## 2. Project Context
EXTROLY launches in Pune with custom Email + Password + 6-digit Email OTP (`10m` TTL, `60s` cooldown, `5`-attempt cap) and enforces a strict `18+` India DPDP Act 2023 age gate before writing any user/profile data (`PRD §22.1`, `TRD §9`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.2, §16 AC-1, §22.1)
- `docs/technical/TRD.md` (§8, §9 Authentication, §14 #1)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.2 Tables 1–2, §9 Redis OTP, §11.1 Endpoints, §12 Ex 1)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-010`)

## 4. Objective
Implement `AuthModule` exposing all `10` core authentication endpoints (`register`, `verify-otp`, `resend-otp`, `login`, `refresh`, `logout`, `forgot-password`, `reset-password`, `change-password`, `GET /auth/me`) backed by Argon2id, Redis OTP state, and `user_sessions` reuse detection.

## 5. Exact Scope
- `AuthController` (`/api/v1/auth/*`), `AuthService`, `OtpService`, `TokenService`, `EmailAdapter` interface (local console-dev transport + Resend/SMTP provider plug cleanly).
- `POST /auth/register`: Validate IST age `>= 18` **first** (`422 AGE_UNDER_18`, store **zero** DB rows if under-18!), hash password with Argon2id, insert `users (UNVERIFIED)` + `user_profiles` + `notification_preferences` inside transaction, write hashed 6-digit OTP to Redis `otp:verify:register:{sha256_email}` (`600s` TTL) + `60s` cooldown, return masked email.
- `POST /auth/verify-otp`: Constant-time hash compare, increment attempts (`max 5` deletes OTP -> `429 OTP_LOCKED`), mark `email_verified_at` & `status = 'ACTIVE'`, issue `15m` JWT (`sub, jti, role`) + `30d` opaque refresh token hashed (`SHA-256`) into `user_sessions` (`token_family_id`).
- `POST /auth/login`, `POST /auth/refresh` (rotate refresh hash + **reuse detection revoking entire `token_family_id` on replay!**), `POST /auth/logout` (revoke DB session, flag `jti` in Redis `auth:revoked:jti:{jti}`, deactivate optional `pushToken`), `forgot-password` (identical `200` regardless of email existence), `reset-password` (revokes ALL user sessions & JTIs), `change-password` (verified current password, revokes other sessions), `GET /auth/me`.

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/auth/`, `users/`, `common/guards/`, `infrastructure/redis/`, `migrations/0002_*.sql`, and `packages/contracts/`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/auth/auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `otp.service.ts`, `token.service.ts`, `email.adapter.ts`, `dto/*.dto.ts`
- `apps/api/test/integration/auth.spec.ts`

## 8. Implementation Requirements
- Enforce `@RateLimit` via `RateLimitGuard`: Register `5/hr/IP`, Login `10/15m`, Forgot `3/15m`.
- Fail **closed** (`503`) if Redis fails during OTP issuance or verification (never bypass OTP!).
- Store zero plaintext OTPs or passwords in Pino logs.

## 9. UI/UX Reference Requirements
Return `nextRoute` / `onboardingCompleted` & `lifetimeJoinsCount` in `/auth/me`, `/login`, and `/verify-otp` responses matching `SCR-AUTH-01`, `SCR-AUTH-04`, `SCR-AUTH-05`, and `SCR-AUTH-07`.

## 10. API and Database Requirements
Exact DTOs, status codes (`201`, `200`, `401`, `403`, `409`, `410`, `422`, `429`), and payloads defined in `BACKEND_SCHEMA_API §11.1 & §12`.

## 11. Validation Rules
- Reuse `AuthRegisterSchema` rules from `@extroly/contracts`: password `8–72` chars, email lowercase trim, strict `^\d{6}$` OTP, `acceptedTerms === true`.

## 12. Error Handling
Distinguish `INVALID_CREDENTIALS` (`401`), `EMAIL_UNVERIFIED` (`403`), `ACCOUNT_SUSPENDED` (`403`), `TOKEN_REUSE_DETECTED` (`401`), `OTP_EXPIRED` (`410`), and `COOLDOWN_ACTIVE` (`429`).

## 13. Testing Requirements
- Real Postgres + Redis `Supertest` suite covering:
  1. `<18` signup -> `422 AGE_UNDER_18` & verify `SELECT COUNT(*) FROM users` unchanged.
  2. Valid signup -> wrong OTP x5 -> locked -> resend after cooldown -> verify -> login.
  3. Refresh rotation -> replay old rotated refresh token -> entire token family revoked -> `401 TOKEN_REUSE_DETECTED`.
  4. `forgot-password` non-existent email returns identical `200`; `reset-password` invalidates active refresh sessions.
  5. `SUSPENDED` user rejected at login & `/auth/me`.

## 14. Acceptance Criteria
All `10` Auth endpoints operate end-to-end against Postgres + Redis with all positive and negative security specs passing.

## 15. Definition of Done
Strict TS build, lint, and full `auth.spec.ts` green; update `TASK-010` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement Google Sign-In, Apple Sign-In, or Phone/SMS OTP (`[Phase 2]`).
- Do NOT write mobile screens (`TASK-011/012`) or `DELETE /users/me` (`TASK-040`).

## 17. Completion Report
Report Auth services created, Argon2id/JWT/Redis OTP config verified, `Supertest` test count & results, and `PROGRESS_LOG.md` update.
