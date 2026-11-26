# Development Prompt 25 — Backend Activity Detail & Atomic Participation (`TASK-019`)

## 1. Role
Act as a Senior Database Concurrency & NestJS API Architect guaranteeing race-safe activity seat reservations and privacy-gated location access.

## 2. Project Context
Joining the last spot of a popular Pune activity (`5/6 -> 6/6`) under concurrent mobile taps must never double-book or leak exact `meeting_point_instructions` to unconfirmed viewers (`PRD §16 AC-4`, `BACKEND_SCHEMA_API §7.4`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.6, §14.14 #6–8, #11, #13, §16 AC-4)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.4 Tables 9–11, §7.3–7.4 Concurrency Locking, §11.3 Endpoints)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-019`)

## 4. Objective
Implement `ActivitiesModule` core read & participation APIs (`GET /activities/me`, `GET /activities/:id`, `GET /activities/:id/participants`, `POST /activities/:id/join`, `DELETE /activities/:id/requests/me`, `DELETE /activities/:id/leave`) using PostgreSQL `SELECT ... FOR UPDATE` transactions and separate `activity_join_requests` audit records.

## 5. Exact Scope
- `ActivitiesController`, `ActivitiesService`, `ParticipationService` + exported `ParticipationReadService` (also cleanly upgrading `ProfilesService.getPublicProfile` mutual-activity counts!).
- `GET /activities/me`: `?tab=upcoming|created|past` cursor-paginated list including `pendingRequestCount` for Host & viewer participation status.
- `GET /activities/:id`: Checks `user_blocks` (`404 ACTIVITY_UNAVAILABLE` if blocked or paused), returns viewer context (`viewerRole`, `viewerJoinStatus`, `pendingRequestStatus`, `conversationId` if confirmed/host, **and strips `meetingPointInstructions` strictly to `null` unless Host or `CONFIRMED`!**).
- `GET /activities/:id/participants`: Returns `confirmed[]` (excluding mutually blocked members cleanly if edge overlap occurs) + `pendingRequests[]` populated **strictly** when `actor === host_user_id`.
- `POST /activities/:id/join`: Runs `BEGIN -> SELECT ... FOR UPDATE -> block/verify/new-account-cap(<=3 if <7d & 0 attended)/HOST_REMOVED checks`:
  - `OPEN`: checks `joined_count < max_participants` (else rollback `409 ACTIVITY_FULL`), upserts `activity_participants (CONFIRMED)`, increments `joined_count`, transitions to `'FULL'` if equal, upserts `conversation_members (ACTIVE)` + `SYSTEM` `"Joined"` message, increments `lifetime_joins_count`.
  - `APPROVAL_REQUIRED`: inserts `activity_join_requests (PENDING)` without consuming seat or chat access (`409 PENDING_EXISTS` on duplicate).
- `DELETE /activities/:id/requests/me` & `DELETE /activities/:id/leave` (`role !== HOST`, `<2h` sets `is_late_cancel = TRUE`, reopens `FULL -> PUBLISHED`, removes `conversation_members`, writes `SYSTEM` `"Left"`).

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/activities/`, `profiles/profiles.service.ts`, `migrations/0003_0004`, and `BACKEND_SCHEMA_API §7.4`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/activities/activities.module.ts`, `activities.controller.ts`, `activities.service.ts`, `participation.service.ts`, `participation-read.service.ts`, `dto/*.dto.ts`
- `apps/api/src/modules/profiles/profiles.service.ts` (mutual activity count wire-up)
- `apps/api/test/integration/activities-concurrency.spec.ts`

## 8. Implementation Requirements
- Always acquire lock on `activities` row **first** in every transaction to prevent lock-order deadlocks.
- Emit internal `@nestjs/event-emitter` domain events (`activity.joined`, `activity.join_requested`, `activity.left`) **strictly after `COMMIT`**.
- Prevent `HOST` from calling `/leave` (`400 HOST_CANNOT_LEAVE`).

## 9. UI/UX Reference Requirements
Return `lifetimeJoinsCount` directly in `POST /join` response so mobile triggers `SafetyChecklistSheet` smoothly for `< 3` lifetime joins (`SCR-ACT-01`).

## 10. API and Database Requirements
Follow exact payloads & error codes in `BACKEND_SCHEMA_API §11.3` & `§12 Example 3` (`409 ACTIVITY_FULL`, `403 HOST_REMOVED_PARTICIPANT`).

## 11. Validation Rules
- `introNote <= 140` chars trimmed.
- Reject joins on `DRAFT`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, or `EXPIRED` (`409`).

## 12. Error Handling
Distinguish `ACTIVITY_FULL` (`409`), `PENDING_EXISTS` (`409`), `ALREADY_JOINED` (`409`), `JOIN_LIMIT_EXCEEDED` (`403`), and blocked/unavailable (`404`).

## 13. Testing Requirements
- **Real Postgres Concurrency Integration Suite (`activities-concurrency.spec.ts`):**
  1. **Parallel `Promise.all` Race Test:** Launch `5` concurrent `POST /join` requests when `1` spot remains (`5/6`) -> assert strictly **`1 × 201` + `4 × 409 ACTIVITY_FULL`**, final `joined_count === 6`, `status === 'FULL'`, and strictly `6` `conversation_members`!
  2. Non-confirmed caller on `GET /activities/:id` asserts `meetingPointInstructions === null` & `conversationId === null`; confirmed caller sees exact instructions!
  3. Leaving a `FULL` activity transitions `status` back to `PUBLISHED` and removes user from Group Chat cleanly; rejoined user updates prior `LEFT` row cleanly; `REMOVED` user stays rejected `403`.
  4. Duplicate `APPROVAL_REQUIRED` request rejected `409`; Host receives `pendingRequests[]` while non-host gets `undefined`.

## 14. Acceptance Criteria
Concurrency race test passes reliably (`0` overbookings across repeated runs); gate masking verified zero-leak; `JOIN -> LEAVE -> REJOIN` round-trip clean.

## 15. Definition of Done
Concurrency & participation integration suite passes `100%`; update `TASK-019` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT build Host Approve/Reject/Complete (`TASK-020`) or Create/Edit/Cancel (`TASK-023`).
- Do NOT write mobile UI (`TASK-021`).

## 17. Completion Report
Report transactional lock ordering, `Promise.all` concurrency test run evidence, gate-masking test confirmation, and `PROGRESS_LOG.md` update.
