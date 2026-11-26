# Development Prompt 29 — Backend Activity Creation, Editing & Cancellation (`TASK-023`)

## 1. Role
Act as a Senior NestJS Backend & Geospatial Engineer enforcing public-venue safety, idempotent activity publishing, and host reliability accountability.

## 2. Project Context
Peer hosts publish Pune plans in `<90s` (`OPEN` or `APPROVAL_REQUIRED`), edit details transparently with guaranteed participant alerts, and cancel responsibly (`POST`, `PATCH`, `POST /cancel`, `DELETE` draft in `BACKEND_SCHEMA_API §11.3`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.6 #1–3, §14.14 #5–8 & #13, §16 AC-3 & AC-5, §22.2)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.4 Table 9, §7.2 Transitions, §11.3 Create/Edit/Cancel, §14 Validation, §15 Rules)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-023`)

## 4. Objective
Implement `POST /api/v1/activities`, `PATCH /api/v1/activities/:id`, `POST /api/v1/activities/:id/cancel`, and `DELETE /api/v1/activities/:id` (drafts only) with residential-venue protection, `Idempotency-Key`, atomic Group Chat creation, and edit/cancel alert fan-out hooks.

## 5. Exact Scope
- `POST /api/v1/activities`:
  - Check verified email (`VerifiedEmailGuard`), `hosting_restricted_until < NOW()`, and new-account limit (`< 7 days & 0 attended` capped at `1` active upcoming hosted plan -> `403 HOSTING_LIMIT_EXCEEDED`).
  - Optional `Idempotency-Key` header (`5m` Redis cache preventing double-publishes on flaky Pune mobile connections).
  - Run `containsResidentialKeywords(venueName + ' ' + venueAddress + ' ' + meetingPointInstructions)` from `@extroly/contracts` -> **`422 RESIDENTIAL_VENUE_DETECTED`**! Verify `isPublicVenueConfirmed === true` and `lat/lng` within Pune geofence (`18.0..19.0, 73.0..74.5`).
  - Verify `startTime >= NOW() + 30m` & `<= NOW() + 60d`, `endTime > startTime`, `capacity 2–30` (`50` allowed strictly for seed community Admin!).
  - Validate optional `coverAssetId` via `MediaService.assertOwnedActiveAsset` and `communityId` admin/host permission cleanly (querying `community_members` if provided).
  - ACID Commit (if `status === 'PUBLISHED'`): insert `activities (joined_count=1)`, insert Host into `activity_participants (HOST, CONFIRMED)`, insert `conversations (ACTIVITY_GROUP)`, insert Host into `conversation_members (HOST)`, emit `activity.published` post-commit.
- `PATCH /api/v1/activities/:id` (`HostOwnershipGuard`): Reject decreasing `maxParticipants < joinedCount` (`422`), run residential check on updated location, require `confirmNotifyParticipants === true` (`409 CONFIRM_IMPACT_REQUIRED`) if changing `startTime / endTime / venueName / venueAddress / lat / lng / meetingPointInstructions` while `joinedCount > 1`, insert `SYSTEM` message into Activity Chat & emit `activity.updated` post-commit.
- `POST /api/v1/activities/:id/cancel` (`HostOwnershipGuard`): Require reason enum, expire `PENDING` join requests, archive chat (`READ_ONLY`, `archived_at = NOW()+24h`), increment `late_cancel_count_30d` (setting `14d hosting_restricted_until` at `3rd` penalty within `30d`!) if `< 4h` before start & `joinedCount >= 3`, emit `activity.cancelled` (with critical email flag).
- `DELETE /api/v1/activities/:id`: Strictly `DRAFT` only (`409 MUST_CANCEL_PUBLISHED` on published!).

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/activities/`, `media/media.service.ts`, `@extroly/contracts`, and `migrations/0003`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/activities/activities.service.ts`, `activities.controller.ts`
- `apps/api/src/modules/activities/dto/create-activity.dto.ts`, `update-activity.dto.ts`, `cancel-activity.dto.ts`
- `apps/api/test/integration/activities-write.spec.ts`

## 8. Implementation Requirements
- Set spatial column atomically via parameterized `ST_SetSRID(ST_MakePoint($lng, $lat), 4326)::geography`.
- Keep all notification email/push dispatches outside the DB transaction using `@nestjs/event-emitter` post-commit.

## 9. UI/UX Reference Requirements
Accept nullable `coverAssetId` seamlessly so default Category Cover artwork works immediately (`SCR-CRT-01`).

## 10. API and Database Requirements
Exact contracts in `BACKEND_SCHEMA_API §11.3` (`POST`, `PATCH`, `POST /cancel`, `DELETE` draft).

## 11. Validation Rules
Verify **PRD #6/#7 open decisions** (`visibility` / `women_only`)—keep `vibeTags` allowlist clean and extensible without adding unapproved Invite-Only endpoints yet unless approved in `§15`.

## 12. Error Handling
Return structured field errors on residential regex hit, time bounds (`422 PAST_START_TIME`), capacity conflict (`422`), and hosting throttle (`403 HOSTING_LIMIT_EXCEEDED`).

## 13. Testing Requirements
- Real Postgres+PostGIS & Redis `Supertest` suite verifying:
  1. `POST /activities` creates Activity (`joined_count = 1`) + Host participant + `ACTIVITY_GROUP` conversation atomically.
  2. Duplicate `Idempotency-Key` returns existing ID without creating second activity.
  3. `"Flat No 204 Baner"` rejected `422`, while `"Flat White Roasters, FC Road"` succeeds `201`!
  4. `PATCH` schedule edit with `2` guests fails `409` without `confirmNotifyParticipants: true` and writes `SYSTEM` chat message when confirmed.
  5. `3` `<4h` host cancellations in 30d trigger `14d` hosting restriction.

## 14. Acceptance Criteria
All `4` activity write endpoints enforce spatial, residential, rate-limit, idempotency, and edit-notification guarantees cleanly.

## 15. Definition of Done
Integration tests pass `100%`, lint & TS clean; update `TASK-023` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write mobile wizard UI (`TASK-024/025`).
- Do NOT accept payments or currency gateways (`[Phase 3]`).

## 17. Completion Report
Report created DTOs/endpoints, residential regex test verification (`Flat White Cafe` vs private flats), idempotency evidence, and `PROGRESS_LOG.md` update.
