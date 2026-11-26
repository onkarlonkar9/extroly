# Development Prompt 32 — Backend PostGIS Map Viewport & Clustering API (`TASK-026`)

## 1. Role
Act as a Senior PostGIS Spatial Engineer & NestJS Performance Architect implementing sub-100ms bounding-box activity map queries with airtight privacy controls.

## 2. Project Context
EXTROLY Map (`SCR-EXP-02`) loads ONLY activities within the visible screen viewport (`ST_MakeEnvelope`) rather than streaming the whole city, switching smoothly to `ST_SnapToGrid` server-side aggregates when counts exceed `200`, while guaranteeing zero personal coordinates or locked meetup gates leak (`TRD §12.2`, `BACKEND_SCHEMA_API §8`).

## 3. Documents to Read First
- `docs/product/PRD.md` (§18 Map Product Requirements, §19 Location Privacy)
- `docs/technical/TRD.md` (§12 Mapbox & Location Architecture)
- `docs/technical/BACKEND_SCHEMA_API.md` (§8 PostGIS Design, §11.4 `map` & `preview` endpoints, §12 Ex 2)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-026`)

## 4. Objective
Implement `GET /api/v1/discovery/map` and `GET /api/v1/discovery/map/:activityId/preview` inside `DiscoveryModule` backed by PostGIS functional geometry `GIST` index, `ST_SnapToGrid` fallback clustering, block exclusion, and strict gate masking.

## 5. Exact Scope
- `MapDiscoveryService`, `dto/map-bounds.dto.ts`, wire routes in `DiscoveryController`.
- `GET /api/v1/discovery/map`:
  - Query params: `north`, `south`, `east`, `west`, `zoom` (`0..22`), plus shared Explore filters (`q`, `categorySlug`, `dateWindow`, `costType`, `vibe[]`, `matchInterests`).
  - Guard bbox validity (`north > south`, `east > west`, valid Pune/WGS84 bounds, max bbox span `<= 2.0°` preventing city-dump scraping).
  - Query filtered count within `venue_location::geometry && ST_MakeEnvelope(...)`: if `count <= 200` (or `zoom >= 13`), return `mode: 'PINS'` (`<= 200` public venue pin summaries including rounded cost badge `"Free · KP"` / `"₹150 · Baner"`); if `> 200` zoomed-out, return `mode: 'CLUSTERS'` via PostGIS `ST_SnapToGrid` returning `{ clusterId, centerLat, centerLng, count, expansionBounds }`.
- `GET /api/v1/discovery/map/:activityId/preview`: Compact `MapPreviewCard` DTO (`title, category, venueName, neighborhoodName, startTime, costLabel, joinedCount, maxParticipants, hostFirstName, roundedDistanceKm, coverUrl, viewerStatus`) — **strictly strips `meetingPointInstructions`!**

## 6. Existing Files to Inspect
Inspect `apps/api/src/modules/discovery/`, `migrations/0003_communities_activities.sql` (verify `idx_activities_venue_geom_gist`), and `explore.service.ts` (reuse shared filter & block predicates without duplicating SQL logic!).

## 7. Files Expected to Create or Modify
- `apps/api/src/modules/discovery/map-discovery.service.ts`, `dto/map-bounds.dto.ts`, `shared/filter-predicate.helper.ts`
- `apps/api/src/modules/discovery/discovery.controller.ts`
- `apps/api/test/integration/discovery-map-postgis.spec.ts`

## 8. Implementation Requirements
- Extract shared filter & bidirectional `user_blocks` WHERE-clause builder shared cleanly between `ExploreService` (`TASK-016`) and `MapDiscoveryService` (`zero duplicated filter logic`!).
- Verify `EXPLAIN ANALYZE` hits functional `GIST` index `(venue_location::geometry)` cleanly (`no Seq Scan` on large datasets!).
- Never store or log optional `lat/lng` preview query parameters.

## 9. UI/UX Reference Requirements
Output `pinBadge` (`"Free · KP"`, `"₹150 · Baner"`), `isUrgent` (`spotsLeft <= 2 || isToday`), and rounded `0.5 km` distance matching `UI_UX_BRIEF §14`.

## 10. API and Database Requirements
Exact contracts & GeoJSON/pin payload structure in `BACKEND_SCHEMA_API §11.4` & `§12 Example 2`.

## 11. Validation Rules
Reject inverted bboxes (`south >= north`), out-of-range coordinates (`|lat| > 90`, `|lng| > 180`), or excessive span (`> 2°`) with `400 BBOX_INVALID`.

## 12. Error Handling
Return `404` on `/preview` for deleted, blocked, or `moderation_paused` activities.

## 13. Testing Requirements
- Real Postgres + PostGIS integration suite verifying:
  1. Only activities inside test Koregaon Park bbox return (`Baner` pin excluded cleanly).
  2. Shared Explore filters (`category + free`) match identical items across List & Map.
  3. Blocked host activity disappears from viewport pins & `/preview` returns `404`.
  4. `> 200` synthetic activities trigger `mode: 'CLUSTERS'` cleanly.
  5. `meetingPointInstructions` & exact user coordinates NEVER appear anywhere in response JSON.

## 14. Acceptance Criteria
1. Map viewport + clustering + preview APIs operate reliably with verified `GIST` index queries.
2. Privacy & block assertions pass `100%`.

## 15. Definition of Done
Integration tests pass `100%`, zero duplicated filter SQL, lint & TS clean; update `TASK-026` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write mobile `@rnmapbox/maps` UI (`TASK-027`).
- Do NOT return personal live user pins or Ghost Mode fields (`[Phase 3]`).

## 17. Completion Report
Report created PostGIS spatial helpers, `EXPLAIN ANALYZE` index scan confirmation, filter reuse refactor, and integration test results.
