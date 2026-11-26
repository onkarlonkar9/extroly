# Development Prompt 34 — Map/List Filter Synchronization & Geospatial Privacy QA (`TASK-028`)

## 1. Role
Act as a Senior Mobile State & Privacy QA Engineer guaranteeing seamless UX continuity between List & Map discovery and zero location-privacy leaks.

## 2. Project Context
Users fluidly toggle `List <-> Map` inside Tab 2 (`Explore`), pan across Pune neighborhoods, inspect plans in `SCR-ACT-01`, and press Back—never expecting filters, search text, camera zoom, or privacy invariants to break (`APP_FLOW §6 & §11`, `PRD §19`).

## 3. Documents to Read First
- `docs/product/APP_FLOW.md` (§6 Explore, §11 Map Discovery, §19.4 & §19.7 Transitions)
- `docs/design/UI_UX_BRIEF.md` (§14 Map UX, §19 Consistency)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-028`)

## 4. Objective
Synchronize shared `Explore` & `Map` Zustand state (filters, query, saved camera viewport, selected pin recovery on Back), build Map-level Empty recovery states (`Zoom out to all Pune` / `Create plan here`), and execute automated geospatial privacy assertions.

## 5. Exact Scope
- Store last Mapbox camera `{ center, zoom }` & `selectedActivityId` cleanly inside `useExploreFilterStore` (UI state only—zero entity cache duplication!).
- Verify bidirectional updates: modifying filters inside `FilterBottomSheet` while in Map view immediately refreshes pins inside current viewport bounds; toggling back to `List` (`SCR-EXP-01`) renders exact matched results without re-typing `q`.
- Handle Empty Map viewport state cleanly: floating bottom pill `"No upcoming plans in this area"` with `Zoom out to all Pune` (flies camera to Pune overview `11.8` zoom) & `Create plan here` (pre-fills neighborhood/center cleanly into `Create` wizard draft!).
- Return-from-Detail guarantee: navigating `SCR-EXP-02 -> MapPreviewCard -> SCR-ACT-01 -> Back` restores camera zoom and preview card selection smoothly.
- Run privacy log & DTO audit verifying client never emits `lat/lng` on Home/Explore unless GPS permission explicitly granted AND server logs record `0` coordinates.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/explore.tsx`, `exploreFilterStore.ts`, `ExploreMapView.tsx`, `createDraftStore.ts`, and `FilterBottomSheet.tsx`.

## 7. Files Expected to Create or Modify
- `apps/mobile/src/features/explore/store/exploreFilterStore.ts`
- `apps/mobile/src/features/map/components/ExploreMapView.tsx`, `MapEmptyOverlay.tsx`
- `apps/mobile/app/(tabs)/explore.tsx`
- `apps/mobile/src/features/map/__tests__/map-list-sync.test.tsx`

## 8. Implementation Requirements
- Keep List scroll position & Map camera bounds independently memorable during the active Explore session cleanly.
- Clear `selectedActivityId` automatically if updated filters exclude that pin.

## 9. UI/UX Reference Requirements
Match `UI_UX_BRIEF §14.3` Empty & Loading pill layout seamlessly (`80dp` clearance above `BottomTabBar`).

## 10. API and Database Requirements
No new API endpoints; verify shared query params between `/discovery/explore` and `/discovery/map`.

## 11. Validation Rules
Verify Map -> `Create plan here` respects Step 2 Pune geofence & `>= +30m` time defaults cleanly.

## 12. Error Handling
Clear invalid pin selection toast `"Plan ended"` if tapped pin disappears between map refresh and preview fetch (`404`).

## 13. Testing Requirements
- **RNTL + MSW** integration suite testing:
  1. Filter `Sports + Free` applied in List stays active in Map & vice versa.
  2. Empty Map viewport renders `"Zoom out to all Pune"` + `"Create plan here"` pre-filling `createDraftStore`.
  3. Returning back from Detail preserves Map camera zoom/pin selection cleanly.
  4. Pin disappearing (`404`) closes Preview Sheet cleanly showing `"Plan ended"` toast.

## 14. Acceptance Criteria
1. Seamless zero-loss `List <-> Map <-> Detail` round-trip navigation verified.
2. All automated geolocation privacy assertions pass cleanly.

## 15. Definition of Done
Tests pass `100%`, lint & TS pass; update `TASK-028` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT introduce heatmap tiles or friend dots (`[Phase 2/3]`).

## 17. Completion Report
Report state synchronization architecture verified, empty/stale-pin handlers tested, privacy audit outcomes, and `PROGRESS_LOG.md` update.
