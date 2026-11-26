# Development Prompt 35 — Backend Connections Graph APIs (`TASK-029`)

## 1. Role
Act as a Senior Backend Social Graph Engineer implementing EXTROLY's friendship-first, activity-anchored connections APIs.

## 2. Project Context
Unlike dating apps or open stranger directories, EXTROLY restricts friend requests (`connection_requests`) in MVP strictly to users who **share at least one active/past activity OR joined community**—blocking cold spamming, enforcing `30-day` quiet decline cooldowns, and maintaining canonical `user_a < user_b` friendships (`PRD §14.8 & §20`, `BACKEND_SCHEMA_API §11.5`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.8 People Discovery & Connections, §20 Social Discovery)
- `docs/technical/BACKEND_SCHEMA_API.md` (§4.5 Tables 14–15, §11.5 Endpoints, §15 Business Rules)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-029`)

## 4. Objective
Implement `ConnectionsModule` (`POST /connections/requests`, `GET /connections/requests`, `DELETE /requests/:id`, `POST /accept`, `POST /decline`, `GET /connections`, `DELETE /connections/:userId`) enforcing shared activity/community context, block checks, silent decline cooldowns, and mutual activity enrichment on `ProfilesService`.

## 5. Exact Scope
- `ConnectionsController`, `ConnectionsService`, `dto/*.dto.ts`:
  - `POST /api/v1/connections/requests`: Validate target exists & not `me`, check zero `user_blocks`, not already in `user_connections`, no active `cooldown_until > NOW()`, rate limit `20/24h`, **and verify BOTH `actor` and `recipient` share active/completed `activity_participants (role/CONFIRMED)` in `sourceActivityId` OR `community_members` in `sourceCommunityId`** (`403 NO_SHARED_CONTEXT` otherwise!).
  - `GET /api/v1/connections/requests?direction=received|sent`: Cursor list returning requester/recipient summary + `"Met at <Plan Title>"` context.
  - `DELETE /api/v1/connections/requests/:requestId`: Requester withdraws `PENDING`.
  - `POST /api/v1/connections/requests/:requestId/accept`: Recipient-only ACID transaction -> marks request `ACCEPTED`, inserts `user_connections (LEAST(a,b), GREATEST(a,b))`, emits `connection.accepted` event post-commit.
  - `POST /api/v1/connections/requests/:requestId/decline`: Recipient-only -> marks `DECLINED`, sets `cooldown_until = NOW() + 30 days` **silently without emitting negative notification to sender!**
  - `GET /api/v1/connections`: Cursor search (`?q` on `display_name`) excluding blocked accounts cleanly.
  - `DELETE /api/v1/connections/:connectionUserId`: Removes row from `user_connections` silently AND sets any existing `DIRECT` conversation `status = 'LOCKED'` cleanly!
- Check **PRD #5 open decision**: ensure `1:1` direct chats stay scoped cleanly to accepted Connections unless explicitly extended post-founder sign-off.
- Export `ConnectionsReadService` so `ProfilesService.getPublicProfile` accurately populates `connectionState` (`NONE | PENDING_SENT | PENDING_RECEIVED | CONNECTED`) and `SHARED_CONTEXT_ONLY` check cleanly!

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/connections/`, `profiles/profiles.service.ts`, `migrations/0004_connections_messaging.sql`, and `BACKEND_SCHEMA_API §4.5 & §11.5`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/connections/connections.module.ts`, `connections.controller.ts`, `connections.service.ts`, `connections-read.service.ts`, `dto/*.dto.ts`
- `apps/api/src/modules/profiles/profiles.service.ts` (wire exact `connectionState` & context check)
- `apps/api/test/integration/connections.spec.ts`

## 8. Implementation Requirements
- Rely on partial unique index `(LEAST(requester_id, recipient_id), GREATEST(requester_id, recipient_id)) WHERE status = 'PENDING'` so concurrent mutual requests handle cleanly (`409` or atomic match policy).
- Inject `excludeBlockedUsers` consistently in `GET /connections` & `GET /requests`.

## 9. UI/UX Reference Requirements
Supply `latestSharedPlanTitle` & `mutualPlansCount` directly inside `GET /connections` supporting `SCR-PPL-01/02` and `SCR-MSG-03`.

## 10. API and Database Requirements
Exact contracts for all `7` Connection endpoints in `BACKEND_SCHEMA_API §11.5`. **Do NOT create global People Search `GET /people/discover` (`[Phase 2]`).**

## 11. Validation Rules
`introNote <= 140` chars; `sourceActivityId` OR `sourceCommunityId` required and verified cleanly in SQL.

## 12. Error Handling
Return `403 NO_SHARED_CONTEXT` to prevent cold-DM fishing; return `409 COOLDOWN_ACTIVE` silently worded politely (`"Request cannot be sent right now"`—never revealing explicit rejection!).

## 13. Testing Requirements
- Real Postgres+Redis `Supertest` suite verifying:
  1. Strangers without shared activity/community fail `403 NO_SHARED_CONTEXT`.
  2. Mirror simultaneous requests between A->B & B->A caught safely without duplicate pending rows.
  3. Decline sets `30d` cooldown, returns `409` on repeat, and triggers **zero** notifications to requester!
  4. Remove connection removes bidirectional pair AND locks active `DIRECT` chat (`status = 'LOCKED'`).

## 14. Acceptance Criteria
All `7` Connections APIs pass integration tests and lock unapproved cold-connecting completely.

## 15. Definition of Done
Integration tests green, lint & TS clean; update `TASK-029` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT create global People Search, Suggested People directory, or dating-style gender filters (`[Phase 2 / Forbidden]`).

## 17. Completion Report
Report created Connections endpoints & context guards, verified silent-decline & `LOCKED` DM behavior, and test results.
