# Development Prompt 51 — Mobile End-to-End Critical Journeys (`Maestro`) (`TASK-045`)

## 1. Role
Act as a Senior Mobile QA Automation Engineer implementing deterministic end-to-end mobile flows on Expo Development Builds (`expo-dev-client`).

## 2. Project Context
Unit/RNTL tests mock network layers; before MVP sign-off, all `5` release-critical offline-meetup journeys (`TRD §16.3`) plus offline resilience and deep-link recovery must pass end-to-end via **Maestro** driving the compiled Dev Build against a live seeded NestJS + Postgres + Redis backend!

## 3. Documents to Read First
- `docs/technical/TRD.md` (§16.1 & §16.3 Critical Journeys)
- `docs/product/APP_FLOW.md` (§1–19 & §21 UI States/Edge Cases)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-045`)

## 4. Objective
Write and execute complete Maestro E2E suites (`apps/mobile/.maestro/*.yaml`) validating every critical MVP user journey on the real Expo Dev Build emulator against live local API/WS services, fixing any integration bugs discovered cleanly.

## 5. Exact Scope
Author reproducible Maestro flows (plus clean DB test reset/re-seed hook before suite):
1. **`01_auth_onboarding.yaml`:** Test DOB `< 18` -> `SCR-AUTH-07` block; Register `18+` user -> verify Email OTP -> complete `4`-step Setup (picking `3+` interests, skipping GPS via manual `Baner` neighborhood) -> confirm Home Feed visible.
2. **`02_discovery_map_join.yaml`:** Explore filters (`List <-> Map`) -> EXTROLY Map pin tap Preview (verify gate hidden) -> Activity Detail -> Join Open Plan -> Safety Tips pre-join checklist -> confirm **Exact Meetup Gate** & **Activity Chat** unlock!
3. **`03_create_approve_cancel.yaml`:** Tab 3 `+` Create Wizard -> verify residential keyword inline warning (`"flat no"`) -> fix to public cafe -> Preview checks **`1/4 going`** -> Publish -> Second account Requests to Join -> Host approves in `SCR-ACT-02` -> Host edits gate note & cancels plan cleanly.
4. **`04_chat_retry_connections.yaml`:** Activity Chat live message delivery -> simulate network drop/offline banner -> send failure `! Failed — Tap to retry` -> reconnect & retry verifying zero duplicate message bubbles -> View co-participant -> `Connect` -> Accept -> `1:1 Direct Chat`.
5. **`05_safety_block_delete.yaml`:** Submit unified Report (`SCR-SAF-05`) -> Offline emergency helpline `1091` verification -> Block user -> confirm `User Unavailable` -> Settings (`SCR-SET-04`) Delete Account -> confirm redirect to Welcome & login denied.

Add stable `testID` attributes across mobile interactive targets ONLY where needed (preserving `UI_UX_BRIEF` styling identically!).

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/`, `apps/api/src/infrastructure/database/seeds/`, and `TRD §16`.

## 7. Files Expected to Create or Modify
- `apps/mobile/.maestro/01_auth_onboarding.yaml` .. `05_safety_block_delete.yaml`, `README.md` (local Maestro run instructions)
- Stable `testID` props in affected screen files + minimal integration bugfixes if uncovered.

## 8. Implementation Requirements
- OTP automated retrieval in test runs must ONLY work under non-production `NODE_ENV=test` / local seed helper (never weaken production OTP verification!).
- Test offline mode realistically using emulator airplane/network toggles or local proxy disconnect where Maestro supports it cleanly.

## 9. UI/UX Reference Requirements
Verify zero visual overlap, `Tab 4 = Inbox` everywhere, and `OfflineStatusBanner` clarity during E2E screenshots.

## 10. API and Database Requirements
Ensure re-seed script resets test DB cleanly between E2E runs (`TASK-008`).

## 11. Validation Rules
Verify form error states remain non-destructive during invalid attempts (`residential`, `wrong password`).

## 12. Error Handling
Verify unauthenticated deep-link tap (`extroly://activities/:id`) signs in and lands directly on Activity Detail!

## 13. Testing Requirements
- Execute **all `5` Maestro E2E suites** + RNTL regression suite after any final integration code fixes. Zero skipped flows.

## 14. Acceptance Criteria
1. All `5` critical MVP Maestro E2E journeys pass against live Dev Build + NestJS + Postgres/PostGIS + Redis.
2. Offline chat retry, residential check, gate unlock, block isolation, and DPDP deletion verified end-to-end live.

## 15. Definition of Done
Maestro E2E & RNTL full suites green cleanly; update `TASK-045` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT add cloud device-farm CI pipelines or Detox migrations.
- Do NOT hardcode fake API mocks inside production mobile builds.

## 17. Completion Report
Report executed Maestro flows, pass counts & screenshots/run verification, integration fixes applied cleanly, and `PROGRESS_LOG.md` update.
