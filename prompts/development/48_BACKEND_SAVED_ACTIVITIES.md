# Development Prompt 48 — Backend Saved Activities Bookmarks (`TASK-042`)

## 1. Role
Act as a Senior NestJS Backend Developer completing user bookmarks cleanly integrated with Discovery filtering and block enforcement.

## 2. Project Context
Users bookmark interesting Pune plans from Home, Explore, or Activity Detail (`SCR-SAV-01`), expecting instant idempotent toggles, `isSaved` state across feed items, and automatic exclusion of blocked/moderated plans (`PRD §14.12`, `BACKEND_SCHEMA_API §11.4`).

## 3. Documents to Read First
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.4 Table 13 `saved_activities`, §11.4 `saved` endpoints)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-042`)

## 4. Objective
Implement `SavedActivitiesService` and `POST / DELETE / GET /api/v1/saved` routes cleanly inside `DiscoveryModule`, ensuring `isSaved` syncs across Home, Explore, Map Preview, and Activity Detail DTOs.

## 5. Exact Scope
- `SavedActivitiesService` + `SavedController` (`/api/v1/saved/*`):
  - `POST /api/v1/saved/:activityId`: Verifies activity exists (`deleted_at IS NULL`) and zero `user_blocks` with host; `INSERT ... ON CONFLICT DO NOTHING` returning `{ saved: true }` idempotently.
  - `DELETE /api/v1/saved/:activityId`: Removes row cleanly returning `{ saved: false }` idempotently.
  - `GET /api/v1/saved`: Cursor-paginated bookmarks ordered soonest upcoming first (with completed/cancelled saved plans gracefully tagged via `status` & `viewerStatus`), applying `moderation_paused = FALSE` & bidirectional `user_blocks` exclusion!
- Verify `HomeFeedService`, `ExploreService`, `MapDiscoveryService`, and `ActivitiesService.getById` populate `isSaved: boolean` accurately via single clean SQL `LEFT JOIN` / `EXISTS` check!

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/discovery/`, `activities/activities.service.ts`, and `migrations/0003`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/discovery/saved-activities.service.ts`, `saved.controller.ts`
- `apps/api/src/modules/discovery/discovery.module.ts`, `home-feed.service.ts`, `explore.service.ts`
- `apps/api/src/modules/activities/activities.service.ts` (verify `isSaved` flag populated accurately)
- `apps/api/test/integration/saved-activities.spec.ts`

## 8. Implementation Requirements
- Keep `Saved` idempotent across rapid double-taps (`200 OK` without throwing Postgres PK duplicate exceptions).

## 9. UI/UX Reference Requirements
Return `SavedBookmarkCard` flags (`viewerStatus`, `status`, `isFeedbackEligible`) so `SCR-SAV-01` renders badge states without N+1 detail calls.

## 10. API and Database Requirements
Exact routes `POST/DELETE /api/v1/saved/:activityId` & `GET /api/v1/saved` (`BACKEND_SCHEMA_API §11.4`).

## 11. Validation Rules
Validate `:activityId` UUID param cleanly (`ParseUUIDPipe`).

## 12. Error Handling
Return `404` when saving deleted or blocked-host activity.

## 13. Testing Requirements
- Real Postgres `Supertest` suite verifying: idempotent double-save/double-unsave, blocked-host activity automatically hidden from `GET /saved`, `isSaved: true` reflected on `home`/`explore`/`activities/:id`, and cursor paging cleanly.

## 14. Acceptance Criteria
All `3` `/saved` endpoints and cross-feed `isSaved` states test accurate and leak-free.

## 15. Definition of Done
Integration suite passes `100%`, lint & TS clean; update `TASK-042` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement Phase 2 `Saved Collections / Boards` (`my_collections`).

## 17. Completion Report
Report created Saved endpoints, cross-feed `isSaved` synchronization verification, and `Supertest` results.
