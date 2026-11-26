# Development Prompt 50 — Full Backend Contract, PostGIS `EXPLAIN` & Stress QA (`TASK-044`)

## 1. Role
Act as a Senior Staff Backend QA & Database Reliability Engineer verifying end-to-end contract fidelity, index performance, race safety, and PII hygiene across all `15` NestJS modules.

## 2. Project Context
Before mobile E2E release sweeps, the backend must pass an exhaustive verification pass against `BACKEND_SCHEMA_API.md`: `27` table invariants, `79` REST contracts, `9` Socket.IO events, PostGIS `GIST` query plans (`P95 <= 50ms`), concurrent join race stress tests, and PII log redaction (`PRD §25`, `TRD §15–16`).

## 3. Documents to Read First
- `docs/technical/TRD.md` (§14 Security, §15 Performance Targets, §16 Testing)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4–16, §19 Testing Requirements)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-044`, §11 Testing Strategy)

## 4. Objective
Execute complete API + Socket.IO + PostGIS `EXPLAIN ANALYZE` + `10`-writer race concurrency stress + Pino PII log-redaction audit across fresh migrated & seeded Postgres+PostGIS+Redis environments, fixing any discovered defects cleanly.

## 5. Exact Scope
- **Contract Verification E2E Suite (`apps/api/test/e2e/`):** Walk core journeys across all modules verifying `{ success, data, meta.requestId }` & `{ success: false, error.code/details/requestId }` envelopes matching `BACKEND_SCHEMA_API §10–13`.
- **1,000-Row Pune Spatial Performance Audit:** Generate synthetic temporary Pune stress rows in ephemeral test DB (`1,000` activities across `12` localities) and run PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` on Home, Explore multi-filter, Map Viewport `ST_MakeEnvelope`, Participant roster, Inbox, and Block exclusion queries — verify `GIST` / Composite Index Scans and `P95 <= 50ms` execution time locally!
- **Concurrency Stress Check:** `10` concurrent parallel writers fighting over last `2` seats + concurrent Host `Approve` vs Participant `Leave` verifying `joined_count === confirmed participant COUNT(*) === max_participants` strictly!
- **PII Redaction Audit:** Exercise login, OTP verify, registration `<18`, neighborhood resolve (`lat/lng`), profile edit, report submit; inspect captured Pino JSON log stream checking **0 matches** for passwords, OTP codes, JWTs, emails, DOBs, or raw `lat/lng` values!
- Add any missing safe performance indexes via forward SQL migration (`0006_*.sql` if needed) cleanly without touching business logic scope.

## 6. Existing Files to Inspect
Inspect entire `apps/api/src/`, `apps/api/migrations/`, and `apps/api/test/`.

## 7. Files Expected to Create or Modify
- `apps/api/test/e2e/full-system-regression.e2e-spec.ts`
- `apps/api/test/e2e/postgis-performance-and-pii.spec.ts`
- Minimal bugfix/index patches in `apps/api/src/` (only if QA uncovers defects!)

## 8. Implementation Requirements
- Re-run migrations + Pune seed cleanly from blank DB inside test setup (no reliance on leftover manual DB state).
- Verify zero flaky `setTimeout` sleeps in tests.

## 9. UI/UX Reference Requirements
None (API & Data layer QA).

## 10. API and Database Requirements
Every table constraint & endpoint from `BACKEND_SCHEMA_API.md` verified clean.

## 11. Validation Rules
Verify unknown property injection fails `400` on critical POST/PATCH routes.

## 12. Error Handling
Verify `500` internal exceptions sanitize tracebacks cleanly when `NODE_ENV=production`.

## 13. Testing Requirements
- Execute complete `npm run test` + `npm run test:e2e` across every module (`Auth`, `Profiles`, `Media`, `Discovery`, `Activities`, `Connections`, `Messaging REST + WS`, `Communities`, `Notifications`, `Safety/Moderation`, `Users DPDP Purge`, `Saved`). All tests must pass `100%` after any final fix!

## 14. Acceptance Criteria
1. `100%` backend unit, integration, WS, and E2E regression tests pass with zero skipped assertions.
2. `EXPLAIN ANALYZE` confirms `GIST` spatial index scans (`<= 50ms`) at `1,000` Pune rows.
3. Zero PII strings appear in captured JSON logs.
4. `10`-writer race test preserves strict spot-count invariant.

## 15. Definition of Done
Full regression passes after final edit; report benchmark numbers honestly from actual tool outputs; update `TASK-044` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write mobile Maestro tests (`TASK-045`) or Docker/cloud benchmarking setup.
- Do NOT skip/relax failing assertions.

## 17. Completion Report
Report total passing unit/integration/E2E tests, observed `EXPLAIN ANALYZE` timings, race-test pass evidence, PII audit pass, and any defects fixed.
