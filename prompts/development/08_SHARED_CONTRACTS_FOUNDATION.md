# Development Prompt 08 — Shared Contracts Foundation (`TASK-002`)

## 1. Role
Act as a Senior Full-Stack TypeScript Architect crafting typed contract schemas shared between Expo mobile and NestJS API.

## 2. Project Context
EXTROLY keeps mobile validation, API DTOs, error codes, and domain enums strictly synchronized so features never fail with contract drift between client forms and server controllers.

## 3. Documents to Read First
- `docs/technical/BACKEND_SCHEMA_API.md` (§10 REST Conventions, §11 Endpoints, §14 Validation Rules)
- `docs/technical/TRD.md` (§10, §18, ADR-009)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-002`)

## 4. Objective
Implement `packages/contracts` with canonical API response envelopes, domain enums, domain error code constants, pagination helpers, and reusable pure Zod validation modules (`18+` IST age check, residential-venue blocklist regex, activity bounds).

## 5. Exact Scope
- Response envelope interfaces (`ApiSuccessResponse<T>`, `ApiErrorResponse`, `CursorMeta`).
- Error code constant map matching `BACKEND_SCHEMA_API §10 & §11` (`AGE_UNDER_18`, `OTP_INVALID`, `OTP_EXPIRED`, `OTP_LOCKED`, `TOKEN_REUSE_DETECTED`, `ACTIVITY_FULL`, `RESIDENTIAL_VENUE_DETECTED`, `HOSTING_LIMIT_EXCEEDED`, `NO_SHARED_CONTEXT`, `CHAT_ARCHIVED`, etc.).
- Domain enums (`ActivityStatus`, `JoinRule`, `CostType`, `SkillLevel`, `ComfortTag`, `AvailabilitySlot`, `ProfileVisibility`, `ReportTargetType`, `ReportReason`, `NotificationCategory`, `ConversationType`).
- Pure validation schemas/helpers (`ageIsAtLeast18InIst(dob)`, `containsResidentialKeywords(text)`, `AuthRegisterSchema`, `CreateActivityBoundsSchema`, `SendMessageSchema`, `CreateReportSchema`).

## 6. Existing Files to Inspect
Inspect root `package.json`, `tsconfig.base.json`, and `packages/contracts/` files created in `TASK-001`.

## 7. Files Expected to Create or Modify
- `packages/contracts/src/envelopes.ts`
- `packages/contracts/src/errors.ts`
- `packages/contracts/src/enums.ts`
- `packages/contracts/src/validators/auth.schema.ts`
- `packages/contracts/src/validators/activity.schema.ts`
- `packages/contracts/src/validators/safety.schema.ts`
- `packages/contracts/src/index.ts`
- `packages/contracts/src/__tests__/validators.spec.ts`

## 8. Implementation Requirements
- Residential-venue keyword detector must catch private housing terms (`flat no`, `bhk`, `apartment`, `bungalow`, `my house`, `my room`, `my flat`, `pg room`) while **not** false-positiving on legitimate cafe names such as `"Flat White Cafe"`.
- Date/age check must evaluate exact birth year/month/day boundaries strictly in `Asia/Kolkata` (`IST`, `UTC+05:30`).
- Strip HTML/control character sanitizer helper reusable by both frontend & backend.

## 9. UI/UX Reference Requirements
Validation bounds must match `UI_UX_BRIEF §12`: Display Name `2–40`, Bio `<= 180`, Title `5–70`, Desc `20–800`, Guidelines `<= 300`, Meetup Gate `<= 160`, Request/Conn note `<= 140`, Message `1–1000`, Report details `<= 500`.

## 10. API and Database Requirements
Every enum value exported here must match the PostgreSQL `CHECK` constraints in `BACKEND_SCHEMA_API §4` character-for-character (`PUBLISHED`, `FULL`, `APPROVAL_REQUIRED`, `SHARED_VENUE`, etc.).

## 11. Validation Rules
- Enforce `capacity` peer `2–30` (schema supports up to `50` with seed-admin flag).
- Enforce `startTime >= now + 30m` and `<= now + 60d`, `endTime > startTime`.
- Enforce Pune radius enum `(2, 5, 10, 20)`.

## 12. Error Handling
Map Zod parse failures deterministically into `ValidationDetail[]` (`{ field, message }`) matching `ApiErrorResponse`.

## 13. Testing Requirements
- Jest unit tests testing leap-day `18+` edge cases (`yesterday vs today 18 years ago`), `"Flat White Coffee"` pass vs `"Flat No 402 Sai Residency"` fail, capacity limits, and message blank-whitespace rejection.

## 14. Acceptance Criteria
1. `packages/contracts` builds clean TypeScript types consumable from both `apps/mobile` and `apps/api`.
2. Zero mismatch between exported enums/bounds and `BACKEND_SCHEMA_API.md`.
3. `100%` of validator unit tests pass.

## 15. Definition of Done
Build, lint, typecheck, and Jest unit tests pass; update `TASK-002` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT include React Native or NestJS framework imports inside `packages/contracts` (keep strictly platform-agnostic TypeScript + Zod!).
- Do NOT write infrastructure/DevOps scripts.

## 17. Completion Report
Report exported modules/schemas, Jest test results (`passed/total`), edge cases verified, and confirm `PROGRESS_LOG.md` update.
