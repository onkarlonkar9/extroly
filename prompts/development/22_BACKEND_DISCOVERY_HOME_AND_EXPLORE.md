# Development Prompt 22 — Backend Home Feed Scoring & Explore Engine (`TASK-016`)

## 1. Role
Act as a Senior NestJS & PostgreSQL/PostGIS Performance Engineer implementing deterministic discovery feeds and parameterized multi-filter search.

## 2. Project Context
EXTROLY's Home & Explore discovery drives offline attendance across Pune without ML/black-box models—using a transparent deterministic recommendation formula (`PRD §14.4`), cursor pagination, rounded `0.5 km` distances, and strict safety filtering (`user_blocks` & masked meetup gates).

## 3. Documents to Read First
- `docs/product/PRD.md` (§14.4 Deterministic Recommendation Algorithm, §14.5 Explore)
- `docs/technical/BACKEND_SCHEMA_API.md` (§8 PostGIS, §10 Pagination/Sorting, §11.4 Endpoints `home` & `explore`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-016`)

## 4. Objective
Implement `DiscoveryModule` core services and endpoints (`GET /api/v1/discovery/home` and `GET /api/v1/discovery/explore`) executing rule-based scoring, keyword/filter/sort search, PostGIS radius math rounded to `0.5 km`, and strict block/gate masking.

## 5. Exact Scope
- `DiscoveryController`, `HomeFeedService`, `ExploreService`, `dto/home-query.dto.ts`, `dto/explore-query.dto.ts`.
- `GET /api/v1/discovery/home`: Accepts optional `?neighborhoodId` + ephemeral `?lat&lng`, returning `categories`, `todayPlans` (IST today/tonight), `recommendedPlans` (`Score = 3*SharedInterestMatches + ProximityScore + TimeUrgencyScore + AvailabilityBonus + HostTrustBonus` + cold-start fallback), `nearbyPlans`, `trendingPlans` (high fill ratio still open), `seedCommunities`, and `unreadNotificationsCount`.
- `GET /api/v1/discovery/explore`: Supports `q` (title/desc/venue/neighborhood/category/host ILIKE/GIN), `categorySlug`, `dateWindow` (`any|today|tonight|tomorrow|weekend|custom`), `fromDate/toDate`, `neighborhoodId`, `radiusKm` (`2/5/10/20/city`), `costType` (`all|free|shared`), `vibe[]`, `matchInterests`, `joinRule`, `sort` (`recommended|soonest|nearest|filling_fast`), opaque base64url keyset cursor (`limit <= 50`).

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/discovery/`, `profiles/`, `migrations/0003_*.sql`, `BACKEND_SCHEMA_API §8.2 & §11.4`.

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/discovery/discovery.module.ts`, `discovery.controller.ts`, `home-feed.service.ts`, `explore.service.ts`, `dto/*.dto.ts`, `mappers/activity-summary.mapper.ts`
- `apps/api/test/integration/discovery-home-explore.spec.ts`

## 8. Implementation Requirements
- **Strict SQL Visibility Predicate:** Filter `a.deleted_at IS NULL AND a.moderation_paused = FALSE AND a.status IN ('PUBLISHED','FULL') AND a.start_time > NOW() - INTERVAL '30 minutes'`.
- Inject bidirectional `user_blocks` exclusion (`NOT EXISTS user_blocks` between viewer & host) cleanly via reusable query builder helper.
- **Privacy Guarantee:** Never return `meeting_point_instructions` in Home or Explore summaries; round PostGIS `ST_Distance` to nearest `0.5 km` (`ROUND(meters / 500.0) * 0.5`); never store or log optional `lat/lng` query params.

## 9. UI/UX Reference Requirements
Summaries return clean `costLabel` (`"Free"` vs `"Est. ₹200 split"`), `isFull`, `spotsLeft`, `isSaved`, `roundedDistanceKm`, `coverUrl` (`default_cover_key` fallback if `cover_asset_id IS NULL`) matching `ActivityCard` variants (`UI_UX_BRIEF §13`).

## 10. API and Database Requirements
Exact contracts matching `BACKEND_SCHEMA_API §11.4` (`home` & `explore`), utilizing composite indexes `(status, start_time, neighborhood_id, category_id)` & PostGIS `ST_DWithin`.

## 11. Validation Rules
Clamp `limit` (`1..50`, default `20`); validate `fromDate <= toDate` when `dateWindow === 'custom'`; reject malformed cursors cleanly (`400 INVALID_CURSOR`).

## 12. Error Handling
Handle cold-start empty radius gracefully (returning empty `nearbyPlans` + populated city fallback cleanly without error).

## 13. Testing Requirements
- Real PostgreSQL + PostGIS `Supertest` suite verifying:
  1. Recommendation formula ranks 3-interest + nearby + urgent plan strictly above far/0-interest plans.
  2. Date window filters calculate **Asia/Kolkata (`IST`)** `"Today / Tonight / This Weekend"` correctly!
  3. Blocked hosts completely disappear from viewer's Home & Explore.
  4. Cursor pagination returns non-overlapping distinct pages (`page1 ∩ page2 = ∅`).
  5. Response payload asserts `meetingPointInstructions === undefined` on all returned items.

## 14. Acceptance Criteria
1. Deterministic Home scoring + cold-start fallback verified.
2. Explore multi-filters (`category + date + distance + cost + sort`) return accurate Pune matches in `< 100ms`.
3. Zero blocked plans, paused plans, or secret gates leak.

## 15. Definition of Done
Integration tests pass `100%`, lint & TS clean; update `TASK-016` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write mobile discovery UI (`TASK-017/018`) or Mapbox viewport endpoints (`TASK-026`).
- Do NOT add ML embeddings or vector search (`[Future]`).

## 17. Completion Report
Report scoring implementation details, IST timezone handling, verified `EXPLAIN` index queries, and integration test results.
