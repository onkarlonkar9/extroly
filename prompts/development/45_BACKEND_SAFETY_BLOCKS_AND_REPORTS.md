# Development Prompt 45 — Backend Blocking, Snapshot Reporting & Moderation Triage (`TASK-039`)

## 1. Role
Act as a Senior Trust & Safety Backend Architect implementing airtight bidirectional blocking, immutable forensic report snapshots, automated threshold moderation, and moderator enforcement APIs.

## 2. Project Context
Offline physical safety and harassment prevention are existential for Pune adoption (`PRD §22`). Blocking must isolate both parties immediately across every API; reporting must freeze an immutable JSONB snapshot so offenders cannot edit away abusive listings; `>= 3` unique credible activity reports must automatically pause public visibility (`BACKEND_SCHEMA_API §4.9, §11.9, §15`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.14 Rules #11–12, §22 Safety & Moderation)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.9 Tables 24–27, §11.9 Safety/Moderation endpoints, §12 Ex 4, §15 Rules #4)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-039`)

## 4. Objective
Implement `SafetyModule` & `ModerationModule` (`POST/DELETE/GET /safety/blocks`, `POST /safety/reports`, `GET /safety/reports/me`, `GET /moderation/reports`, `POST /moderation/reports/:id/resolve`) with atomic block cleanup, immutable `evidence_snapshot` capture, `>= 3` report auto-hide, and instant JTI token revocation on user suspend/ban.

## 5. Exact Scope
- `SafetyController`, `BlockService`, `ReportService`:
  - `POST /api/v1/safety/blocks`: Atomic transaction inserting `user_blocks (me, target)`, deleting `user_connections (LEAST/GREATEST)` & pending `connection_requests`, setting any 1:1 `DIRECT` `conversations.status = 'LOCKED'`, removing pending activity join requests from `target` onto `me`'s hosted plans (and `me` onto `target`'s!). Export shared `BlockService.assertNotBlocked(a, b)` & SQL exclusion helper across modules!
  - `DELETE /api/v1/safety/blocks/:userId`: Removes `user_blocks` row (`does NOT auto-restore Connections`!).
  - `GET /api/v1/safety/blocks`: Lists `userId, displayName, avatarInitials, blockedAt`.
  - `POST /api/v1/safety/reports`: Verifies `target` exists (`USER | ACTIVITY | MESSAGE | COMMUNITY`), prevents self-reporting (`400`) & duplicate `(reporter, target)` (`409 ALREADY_REPORTED`), **captures immutable `evidence_snapshot` JSONB** (`profile bio/name` OR `activity title/venue/desc/gate` OR `reported message + surrounding 10 messages` OR `community rules`), auto-assigns `severity_tier = 'P0'` for `'OFFLINE_INCIDENT'`/`'SUSPECTED_UNDERAGE'`, handles optional `alsoBlockUser` atomically, counts unique non-deleted reporters on `'ACTIVITY'` -> at **`>= 3`**, sets `activities.moderation_paused = TRUE` & writes `'AUTO_PAUSE_VISIBILITY'` in `moderation_actions`!
  - `GET /api/v1/safety/reports/me`: Cursor list for `SCR-SAF-06` (`never exposing confidential details about other reporters`).
- `ModerationController` (`RolesGuard('MODERATOR', 'ADMIN')`):
  - `GET /api/v1/moderation/reports`: Prioritized `P0 -> P1 -> P2` queue ordered oldest-first within priority.
  - `POST /api/v1/moderation/reports/:id/resolve`: Executes decision (`WARNING | HIDE_ACTIVITY | CANCEL_ACTIVITY | SUSPEND_USER | BAN_USER | DISMISS`) atomically + writes immutable `moderation_actions` + updates `users.status/suspended_until` + revokes `user_sessions` & writes Redis `auth:revoked:jti:*` lockouts!

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/safety/`, `moderation/`, `auth/token.service.ts`, `migrations/0005_notifications_safety.sql`, and all module query files referencing `user_blocks`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/safety/*` (`safety.module.ts`, `safety.controller.ts`, `block.service.ts`, `report.service.ts`, `dto/*.dto.ts`)
- `apps/api/src/modules/moderation/*` (`moderation.module.ts`, `moderation.controller.ts`, `moderation.service.ts`, `dto/*.dto.ts`)
- `apps/api/test/integration/safety-moderation.spec.ts`

## 8. Implementation Requirements
- Double-check **every** cross-module query (`Home`, `Explore`, `Map`, `Profiles`, `Participants`, `Connections`, `Messaging`, `Communities`, `Saved`) honors `user_blocks` bidirectionally cleanly!
- When reporter submits report on an `ACTIVITY`, also hide/filter any activity already reported by `reporter_user_id` cleanly (via client optimistic filter + server reporter-exclude or `user_blocks`).

## 9. UI/UX Reference Requirements
Return privacy-safe `reporterResolutionNote` in `GET /safety/reports/me` (`SCR-SAF-06`) & `autoBlocked` boolean in `POST /safety/reports` (`SCR-SAF-05`).

## 10. API and Database Requirements
Exact contracts matching `BACKEND_SCHEMA_API §11.9` & `§12 Example 4`.

## 11. Validation Rules
Validate `reason` enum (`HARASSMENT_FLIRTING`, `PRIVATE_RESIDENCE`, `FAKE_SCAM`, `COMMERCIAL_SPAM`, `INAPPROPRIATE_MESSAGE`, `NO_SHOW_MISLEADING`, `SUSPECTED_UNDERAGE`, `OFFLINE_INCIDENT`, `OTHER`), `details <= 500`, `blocker_id !== target`.

## 12. Error Handling
Return `409 ALREADY_REPORTED` cleanly; `403` if regular user hits `/moderation/*`; `400 SELF_BLOCK` / `SELF_REPORT`.

## 13. Testing Requirements
- Real Postgres+PostGIS & Redis `Supertest` suite verifying:
  1. `User A blocks User B` -> Connection deleted, `DIRECT` chat `LOCKED`, User B disappears across `Home / Explore / Map / Profile (404) / Join (404/403)`.
  2. Host edits/deletes abusive activity AFTER report submitted -> `reports.evidence_snapshot` retains original abusive text intact!
  3. `3` unique reports on an activity automatically set `moderation_paused = TRUE` removing it from `/discovery/home` & `/discovery/explore`; `1` user submitting twice rejected `409`.
  4. Moderator suspending User B revokes active sessions and blocks next request with `403`.

## 14. Acceptance Criteria
All `7` Safety & Moderation APIs verified zero-leak under concurrent & adversarial tests.

## 15. Definition of Done
Integration tests green, lint & TS clean; update `TASK-039` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write mobile Safety screens (`TASK-041`) or DPDP account deletion purge (`TASK-040`).
- Do NOT add Aadhaar KYC endpoints (`[Phase 3]`).

## 17. Completion Report
Report created Safety/Moderation services, cross-module block isolation verification matrix, snapshot/auto-pause test results, and `PROGRESS_LOG.md` update.
