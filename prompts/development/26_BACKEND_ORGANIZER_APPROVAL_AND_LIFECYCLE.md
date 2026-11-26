# Development Prompt 26 — Backend Host Approvals, Removal & Lifecycle Scheduler (`TASK-020`)

## 1. Role
Act as a Senior NestJS Backend & Transactional Systems Engineer implementing host moderation controls and automated activity state progression.

## 2. Project Context
Hosts on `Approval Required` activities review requests, manage confirmed rosters cleanly, complete started activities (with optional silent attendance marking), and rely on deterministic background state transitions (`IN_PROGRESS -> COMPLETED`, `EXPIRED`, chat read-only archiving).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.6 #4–8, §17 Lifecycle)
- `docs/technical/BACKEND_SCHEMA_API.md` (§7 Activity Lifecycle Rules, §11.3 Host & Feedback endpoints)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-020`)

## 4. Objective
Implement `HostOwnershipGuard`, Host approval/rejection/removal/completion endpoints, attendee private Feedback endpoint, and `@nestjs/schedule` lifecycle worker jobs inside `ActivitiesModule`.

## 5. Exact Scope
- `HostOwnershipGuard`: Verifies `activities.host_user_id === req.user.sub` (`403 FORBIDDEN` otherwise).
- `POST /api/v1/activities/:id/requests/:requestId/approve`: Locks `activities FOR UPDATE`, verifies `joined_count < max_participants` (else `409 ACTIVITY_FULL`), marks request `APPROVED`, upserts `activity_participants (CONFIRMED)`, increments `joined_count`, sets `'FULL'` & expires remaining `PENDING` requests as `'EXPIRED_FULL'` if full, adds user to `conversation_members` (`SYSTEM` `"Joined"`).
- `POST /api/v1/activities/:id/requests/:requestId/reject`: Marks `DECLINED` cleanly (`no rude note leaked`).
- `DELETE /api/v1/activities/:id/participants/:userId`: Validates mandatory `removalReason` (`DISRUPTIVE | UNRESPONSIVE | DUPLICATE | OTHER`), refuses removing self (`400`), decrements `joined_count` (`FULL -> PUBLISHED`), revokes `conversation_members` (`REMOVED`), sets participant row `status = 'REMOVED'` blocking future rejoin.
- `POST /api/v1/activities/:id/complete`: Requires `now >= start_time` (`409 TOO_EARLY_TO_COMPLETE`), marks `COMPLETED`, saves optional `attendance[]` (`ATTENDED | NO_SHOW` silently updating trust stats).
- `POST /api/v1/activities/:id/feedback`: Requires confirmed attendee after completion (`didHappen`, `matchedDescription`, `groupWelcoming`, `privateComment <= 250`, `safetyFlagged`), `UNIQUE (activity_id, user_id)`.
- `ActivityLifecycleService` (`@Cron` every 1 min): Transitions `PUBLISHED/FULL -> IN_PROGRESS` at `start_time` (when `joined_count >= 2` & expires `PENDING` as `'EXPIRED_TIME'`), solo plans to `EXPIRED` at `start_time + 30m`, `IN_PROGRESS -> COMPLETED` at `end_time`, and updates `conversations.status = 'READ_ONLY'` after archive window (`7d` complete / `24h` cancel).

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/activities/`, `migrations/0003_0004`, and `BACKEND_SCHEMA_API §7`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/activities/guards/host-ownership.guard.ts`
- `apps/api/src/modules/activities/activity-lifecycle.service.ts`, `feedback.service.ts`
- `apps/api/src/modules/activities/activities.controller.ts`, `participation.service.ts`, `dto/*.dto.ts`
- `apps/api/test/integration/activities-lifecycle-host.spec.ts`

## 8. Implementation Requirements
- Keep cron ticks idempotent (`WHERE status = ...` atomic conditional batch updates) so overlapping intervals never double-trigger counts!
- Update `user_profiles.hosted_completed_count` and `attended_count` atomically when transitioning to `COMPLETED` (skipping `'NO_SHOW'`).

## 9. UI/UX Reference Requirements
Supports Host Request Queue (`SCR-ACT-02`), Completion/Feedback (`SCR-ACT-04`), and `My Activities` (`SCR-PRO-02`).

## 10. API and Database Requirements
Implements `6` endpoints from `BACKEND_SCHEMA_API §11.3` (`approve`, `reject`, remove participant, `complete`, `feedback` + lifecycle cron).

## 11. Validation Rules
Mandatory enum `removalReason`; `privateComment <= 250`; cannot mark `complete` before `start_time`.

## 12. Error Handling
Return `409` on approving when already full or completing early; `403` on non-host calls or non-attendee feedback; `409 ALREADY_SUBMITTED` on duplicate feedback.

## 13. Testing Requirements
- Real Postgres `Supertest` suite covering:
  1. Approving final open seat sets `FULL` and auto-expires remaining pending requests (`EXPIRED_FULL`).
  2. Non-host calling Approve/Remove/Complete fails `403`.
  3. Removed participant receives `403` attempting chat history or re-joining.
  4. Lifecycle tick transitions started multi-person activity -> `IN_PROGRESS -> COMPLETED`, solo past start+30m -> `EXPIRED`, and locks archived chat cleanly.
  5. Duplicate feedback submission returns `409`.

## 14. Acceptance Criteria
All `6` host & feedback APIs + automated cron transitions verified accurate under concurrent execution.

## 15. Definition of Done
Integration tests pass `100%`, lint & TS clean; update `TASK-020` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement public 5-star ratings or QR check-in code generation (`[Phase 2]`).
- Do NOT implement Waitlists (`[Phase 2]`).

## 17. Completion Report
Report created guards/services/cron jobs, verified approval concurrency & expiration transitions, and test summary.
