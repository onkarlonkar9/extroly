# Development Prompt 41 — Backend Curated Seed Communities (`TASK-035`)

## 1. Role
Act as a Senior NestJS Backend Developer implementing EXTROLY's lean MVP Community discovery, membership, and official linked-activity endpoints.

## 2. Project Context
Per approved `PRD §14.10`, MVP ships **Curated & Seed Pune Communities** (`KP Morning Runners`, `Pune Urban Sketchers`, etc.) allowing users to browse, join/leave, inspect rosters, and attend linked activities (`SCR-COM-01/02`), while Ops seeds curated clubs via `POST /api/v1/admin/communities` (deferring self-serve Community Creation, Posts & Community Chat cleanly to `[Phase 2]`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.10 Communities, §27 #3 Open Decision)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.7 Tables 19–20, §9 Redis cache, §11.7 Endpoints, §11.9 Admin)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-035`)

## 4. Objective
Implement `CommunitiesModule` (`7` consumer endpoints), `AdminController` seed creation (`POST /api/v1/admin/communities` with `admin_audit_logs`), Redis caching for browse lists, and link validation in `ActivitiesService` when `communityId` is attached.

## 5. Exact Scope
- `CommunitiesController` & `CommunitiesService`:
  - `GET /api/v1/communities` (`q`, `categorySlug`, `neighborhoodId`, `mine=true|false`, cursor paginated; caches un-personalized Pune directory page in Redis `120s`, merges viewer `isJoined` flag cleanly).
  - `GET /api/v1/communities/:id`: Community detail, rules, admin summary, viewer `isJoined`, `viewerRole`, `notifyNewActivities`.
  - `GET /api/v1/communities/:id/activities`: Upcoming linked plans (`activities.community_id = :id`) applying standard block/visibility filters!
  - `GET /api/v1/communities/:id/members`: Members directory (`ADMIN` first, `excludeBlockedUsers` applied cleanly!).
  - `POST /api/v1/communities/:id/join`: Open community (`join_policy === 'OPEN'`) atomic join + `member_count += 1` (idempotent).
  - `DELETE /api/v1/communities/:id/leave`: Refuses leaving if user is sole `ADMIN` (`409 SOLE_ADMIN`), decrements `member_count`.
  - `DELETE /api/v1/communities/:id/members/:userId`: Protected by `CommunityAdminGuard` (`ADMIN` or Ops Moderator; cannot remove self).
- `AdminController` (`RolesGuard('ADMIN')`): `POST /api/v1/admin/communities` creates curated seed community + initial `ADMIN` membership + writes `admin_audit_logs` + clears `cache:v1:communities:seed:*`.
- Update `ActivitiesService.create` (`TASK-023`) to verify `community_members` active `ADMIN` (or verified community policy) cleanly whenever `communityId` is linked!

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/communities/`, `admin/`, `activities/activities.service.ts`, `migrations/0003_0005`, and confirm `PRD #3` remains Lean Seed MVP.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/communities/*` (`communities.module.ts`, `communities.controller.ts`, `communities.service.ts`, `guards/community-admin.guard.ts`, `dto/*.dto.ts`)
- `apps/api/src/modules/admin/admin.module.ts`, `admin.controller.ts`, `admin.service.ts`
- `apps/api/src/modules/activities/activities.service.ts` (official `communityId` validation)
- `apps/api/test/integration/communities.spec.ts`

## 8. Implementation Requirements
- Never cache personalized `isJoined` state inside shared Redis public page keys (`cache:v1:communities:seed:*`).
- Wrap `Join`, `Leave`, and `Admin Create` in transactions maintaining `member_count` consistency.

## 9. UI/UX Reference Requirements
Powers `SCR-COM-01`, `SCR-COM-02` (`Plans | Members | Rules`), Home Communities strip, and Create Step 3 picker.

## 10. API and Database Requirements
Exact contracts for `7` Community endpoints (`BACKEND_SCHEMA_API §11.7`) + `POST /admin/communities` (`§11.9`). **Do NOT expose user self-serve `POST /communities` (`[Phase 2]`).**

## 11. Validation Rules
`slug` matches `^[a-z0-9-]+$`; `name` `3–80`; `rulesText` `20–1000`.

## 12. Error Handling
Return `409 SOLE_ADMIN` on sole admin leave, `403` for non-admin community linking or `admin` calls, `404` on paused/archived communities.

## 13. Testing Requirements
- Real Postgres+Redis `Supertest` suite verifying:
  1. Seed browse/search/`mine=true` accuracy + Redis cache hit.
  2. Atomic Join/Leave `member_count` integrity & `SOLE_ADMIN` `409` guard.
  3. Linked activities list honors block/paused exclusions cleanly.
  4. Regular user calling `POST /admin/communities` gets `403`; `ADMIN` succeeds & creates `admin_audit_logs` record!
  5. Community Admin removing member revokes membership & `community_members` guard fails non-admins `403`.

## 14. Acceptance Criteria
All `8` Community + Ops Seed APIs verified against PostgreSQL & Redis; RBAC and block isolation complete.

## 15. Definition of Done
Integration suite passes `100%`, lint & TS clean; update `TASK-035` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement self-serve Community Creation wizard endpoints, Community Posts feeds, or Community Chat rooms (`[Phase 2]` unless `PRD #3` flipped).

## 17. Completion Report
Report created Communities + Admin Seed endpoints, verified RBAC & counter atomicity tests, and `PROGRESS_LOG.md` update.
