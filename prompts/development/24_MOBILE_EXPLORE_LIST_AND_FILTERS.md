# Development Prompt 24 — Mobile Explore List, Search, Filter & Sort Sheets (`TASK-018`)

## 1. Role
Act as a Senior React Native Frontend Engineer implementing structured search, debounced filtering, cursor pagination, and reusable bottom sheets (`SCR-EXP-01`).

## 2. Project Context
Explore connects keyword queries, multi-axis filters, and sorting seamlessly between List view (`TASK-018`) and Map view (`TASK-027`) via shared Zustand filter state (`APP_FLOW §6`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§11.5 Overlays, §12.2 `SCR-EXP-01`, §19 Consistency)
- `docs/product/APP_FLOW.md` (§6 Explore Journey, §19.4 Transitions)
- `docs/design/stitch_application_ui_redesign/` (`explore`, `filter_bottom_sheet`, `sort_results`, `activity_search_empty_state`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-018`)

## 4. Objective
Implement `SCR-EXP-01` Explore List & Search, shared `useExploreFilterStore`, `FilterBottomSheet`, and `SortBottomSheet` wired to infinite cursor pagination on `GET /api/v1/discovery/explore`.

## 5. Exact Scope
- `useExploreFilterStore` (Zustand): `q`, `categorySlug`, `dateWindow`, `fromDate`, `toDate`, `radiusKm`, `costType`, `vibe[]`, `matchInterests`, `sort`, `viewMode` (`'list' | 'map'`), `setFilter`, `resetFilters`.
- `app/(tabs)/explore.tsx` (`SCR-EXP-01` View):
  - Sticky white header: SearchBar (`300ms` debounce) + `List | Map` segmented pill toggle (Map mode shows clean coming-next wrapper until `TASK-027`).
  - Horizontal quick filter pills (`Filters (N)`, `Sort`, `Today`, `Free`, Category).
  - Active clearable chips strip + `"Explore Communities ->"` banner.
  - Infinite `FlatList` (`useInfiniteQuery`) rendering `<ActivityCard variant="exploreResult" />` + pagination spinner footer.
  - Empty `0 results` state (`EmptyState`: removable active filter chips, `Clear all filters`, and **"Start this plan yourself"** CTA seeding `Create` draft!).
- `FilterBottomSheet.tsx`: Local staging copy committed on `Apply` (`Category`, `Date Window`, `Distance`, `My Interests`, `Cost Type`, `Vibe`) + `Reset all` + accessible `32dp` close icon with `48dp` `hitSlop`.
- `SortBottomSheet.tsx`: Radio sheet (`Recommended | Soonest | Nearest | Spots Filling Fast`).

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/explore.tsx`, `src/shared/components/` (`BottomSheet`, `ActivityCard`, `SearchBar`), and Stitch `filter_bottom_sheet/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/src/features/explore/store/exploreFilterStore.ts`
- `apps/mobile/src/features/explore/api/exploreApi.ts`, `hooks/useExploreSearch.ts`
- `apps/mobile/src/shared/components/FilterBottomSheet.tsx`, `SortBottomSheet.tsx`
- `apps/mobile/app/(tabs)/explore.tsx`
- `apps/mobile/src/features/explore/__tests__/explore-list.test.tsx`

## 8. Implementation Requirements
- Entering Explore via a Home Category Chip sets `categorySlug` cleanly before navigating.
- Preserve typed search query & filters across errors (`Retry` button never wipes search text).
- Preserve `FlatList` scroll offset smoothly when returning Back from `SCR-ACT-01`.

## 9. UI/UX Reference Requirements
Follow `UI_UX_BRIEF §12.2` (`SCR-EXP-01`): `#8EE0FD`/`#00647B` selected chips inside `FilterBottomSheet` (`#1D4ED8` active bar pills), `16dp` margins on main screen (`20dp` inside sheet header), `96dp` bottom clearance.

## 10. API and Database Requirements
Consumes `GET /api/v1/discovery/explore` cursor endpoint (`BACKEND_SCHEMA_API §11.4`).

## 11. Validation Rules
Disable custom date range apply if `toDate < fromDate` with inline date error.

## 12. Error Handling
Offline state serves cached Explore snapshot under `OfflineStatusBanner` pausing infinite scroll fetches cleanly.

## 13. Testing Requirements
- **RNTL + MSW** suite verifying `300ms` debounced query invocation, `FilterBottomSheet` `Apply` vs `Cancel/Close` staging isolation, `0 results -> Create this plan` route params, and infinite cursor append.

## 14. Acceptance Criteria
1. All filter/sort combinations synchronize cleanly with `useExploreFilterStore` and query `/discovery/explore`.
2. Empty results smoothly promote plan creation without dead ends.
3. Accessible radio/checkbox roles pass checks cleanly.

## 15. Definition of Done
RNTL/MSW tests pass `100%`, lint & TS clean; update `TASK-018` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement Mapbox pins/view (`TASK-027`).
- Do NOT add paid ticket price sliders (`[Phase 3]`).

## 17. Completion Report
Report created Explore components/store, verified debounced filter & cursor tests, and `PROGRESS_LOG.md` update.
