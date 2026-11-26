# Development Prompt 33 — Mobile EXTROLY Map View (`SCR-EXP-02`) (`TASK-027`)

## 1. Role
Act as a Senior React Native Geospatial UI Engineer specializing in `@rnmapbox/maps` GeoJSON clustering, tactile markers, and battery/data efficiency on Indian mobile networks.

## 2. Project Context
The **EXTROLY Map** (`SCR-EXP-02`) is EXTROLY's signature Pune discovery differentiator—inspired by Snap Map's spatial immediacy while anchored strictly to **public Pune venues** (`0` personal user dots, graceful permission-denied neighborhood centering, `UI_UX_BRIEF §14`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.2 `SCR-EXP-02`, §13.1 `MapPreviewCard`, §14 Map UX)
- `docs/product/APP_FLOW.md` (§11 Map Discovery Journey, §19.7 Transitions)
- `docs/design/stitch_application_ui_redesign/` (`explore_map`, `map_activity_preview`, `map_filter`, `location_permission_denied`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-027`)

## 4. Objective
Implement `SCR-EXP-02` (`ExploreMapView`) using lazy-mounted `@rnmapbox/maps`, Ice Blue vector style, GeoJSON Supercluster bubbles, tactile Cobalt/White pin pills, `"Search this area"`, `Near me` pre-prompt fallback, `ClusterListSheet`, `MapPreviewCard`, and tile-error recovery.

## 5. Exact Scope
- Lazy-load Mapbox (`ExploreMapView.tsx`) strictly when user activates `Map` inside Explore (protecting cold app launch `< 2.5s` budget!).
- Initial camera centers smoothly on selected Pune neighborhood centroid from `user_profiles` (`default_zoom` `~13–14`) **never prompting GPS on launch**.
- Floating Top Stack (`insets.top + 12dp`): synced SearchBar + `List | Map` toggle, quick Filter chips (`Filters (N)`, `All`, `Wellness`, `Cafes`, `Sports`, `Outdoors`), and `"Search this area"` floating pill triggered cleanly when camera center shifts `> 1.5 km` from last fetched bbox (`onMapIdle` `350ms` debounce).
- Markers & Clusters: GeoJSON `ShapeSource` (`cluster: true`) -> Cobalt cluster bubbles (`36–44dp`, `#1D4ED8` / `#0037B0`, white ring, `Space Mono` counts); tap zooms smoothly or opens `ClusterListSheet` at max zoom overlap. Individual Pin Pills (`Free · KP`) scale `1.08×` (`100ms`) & turn `#1D4ED8` when active, sliding up `MapPreviewCard` (`220ms` decelerate).
- Right floating `my_location` (`40dp`, `48dp` `hitSlop`) opens `PrePermissionModal` -> OS `WhenInUse` GPS -> if granted, flies smoothly; if denied, shows calm toast (`"Showing plans around Baner"`) without nagging.
- Tile/API failure card (`onMapLoadingError`): `"Map couldn't load — Switch to List View"`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/explore.tsx`, `exploreFilterStore.ts`, `src/shared/components/ActivityCard.tsx`, `PrePermissionModal.tsx`, and Stitch `explore_map/code.html` + `map_activity_preview/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/src/features/map/components/ExploreMapView.tsx`, `MapPreviewCard.tsx`, `ClusterListSheet.tsx`, `MapPinMarker.tsx`
- `apps/mobile/src/features/map/hooks/useMapDiscovery.ts`, `mapboxStyle.ts`
- `apps/mobile/app/(tabs)/explore.tsx` (mount `ExploreMapView` cleanly when `viewMode === 'map'`)
- `apps/mobile/src/features/map/__tests__/explore-map.test.tsx`

## 8. Implementation Requirements
- **Strict Corrections Over Stitch HTMLs (`UI_UX_BRIEF §19`):**
  1. Keep **Tab 4 = `Inbox`** (ignore `explore_map`'s wrong `Groups` tab!).
  2. Strip unjoined `"Meeting point"` link and `"Directions"` button from `MapPreviewCard` (`map_activity_preview/code.html` bug!) unless `viewerStatus` is Confirmed/Host.
  3. Zero personal user avatars or dots anywhere on the map!
- Provide accessible TalkBack/VoiceOver sibling button or cluster summary list so non-visual users can browse pins cleanly (`accessibilityRole="button"` labels).

## 9. UI/UX Reference Requirements
Follow `UI_UX_BRIEF §14` visual hierarchy (Level 2 soft floating shadows exclusively on Map UI pills/sheet, `80dp` clearance above `BottomTabBar`).

## 10. API and Database Requirements
Consumes `GET /api/v1/discovery/map` & `GET /api/v1/discovery/map/:id/preview`.

## 11. Validation Rules
Ignore duplicate idle triggers if viewport delta `< 50m`; throttle rapid pan fetches cleanly.

## 12. Error Handling
Tile/offline load failure keeps Discovery accessible via `"Switch to List View"` CTA without blocking tabs.

## 13. Testing Requirements
- Jest + **RNTL** tests (cleanly mocking `@rnmapbox/maps` native views) verifying: pin tap renders `MapPreviewCard` omitting locked `Meeting point` / `Directions`, GPS denied falls back gracefully to Pune locality, `"Search this area"` triggers after `> 1.5 km` pan, and tile error switches cleanly to List view.

## 14. Acceptance Criteria
1. Explore Map renders real seeded Pune pins & clusters cleanly on Expo Dev Build (`expo-dev-client`).
2. `MapPreviewCard` launches `SCR-ACT-01` smoothly without exposing private gate instructions pre-join.
3. Zero Tab 4 regression or personal dots.

## 15. Definition of Done
RNTL tests pass `100%`, native Dev Build verified visually across Pune zoom/pan, TS/lint pass; update `TASK-027` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT enable background location permissions or build Phase 3 Ghost Mode live friend sharing.

## 17. Completion Report
Report Mapbox component structure, verified Stitch privacy/tab overrides, Dev Build map screenshot/smoke outcome, and test results.
