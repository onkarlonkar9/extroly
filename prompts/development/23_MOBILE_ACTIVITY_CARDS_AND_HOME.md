# Development Prompt 23 — Mobile Activity Cards (5 Variants) & Home Feed (`TASK-017`)

## 1. Role
Act as a Senior React Native UI Engineer building the canonical EXTROLY Activity Card component family and Pune Home Feed (`SCR-HOME-01`).

## 2. Project Context
Home (`SCR-HOME-01`) is the primary daily launch experience showcasing illustrated Pune atmosphere paired with clean `<= 4`-point activity cards adhering strictly to `UI_UX_BRIEF §12.2` & `§13`.

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.2 `SCR-HOME-01`, §13 Activity Card System, §19 Consistency Audit)
- `docs/product/APP_FLOW.md` (§5 Home Journey)
- `docs/design/stitch_application_ui_redesign/home/code.html`
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-017`)

## 4. Objective
Implement `<ActivityCard />` (all `5` variants), `<CommunityCard />`, and Tab 1 `Home Feed` (`SCR-HOME-01`) consuming `GET /api/v1/discovery/home` cleanly.

## 5. Exact Scope
- `ActivityCard.tsx` supporting `5` variants (`HomeFeedRow`, `ExploreResultCard`, `MapPreviewCard`, `SavedBookmarkCard`, `OrganizerDashboardCard`) strictly bounded to max `4` info points & `<= 2` pills (**NO `4.9★` star ratings, NO attendee stacks on dense cards, `14dp` inner thumbnails, `44dp` circular Spot Ring**).
- `CommunityCard.tsx` (`56dp` rounded icon/thumb, member count, category/locality, `Join` pill).
- `app/(tabs)/index.tsx` (`SCR-HOME-01`): Illustrated Pune hero (`256dp` scrimmed), Brand pill + `Pune · <Locality> v` tapping to `SCR-EXP-03`, Bell icon with unread dot (`-> /notifications`), overlapping `#FFFFFF` `28dp` sheet, SearchBar shortcut (`-> Explore` focus), `4`-col Category circles (`Wellness`, `Cafes`, `Sports`, `Outdoors`), `Happening Today / Tonight` horizontal strip, `Recommended for You`, `Plans Near You`, `Trending in Pune`, `Explore Communities` strip (`See all -> /communities`), Pull-to-Refresh, Skeletons, Radius Empty recovery (`"Expand to 15 km"` & `"Create a plan"`), cached offline rendering. **Omit Phase 2 `Suggested People` strip.**

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/index.tsx`, `src/shared/components/`, `NeighborhoodPickerSheet.tsx`, and Stitch `home/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/src/shared/components/ActivityCard.tsx`, `CommunityCard.tsx`
- `apps/mobile/app/(tabs)/index.tsx`
- `apps/mobile/src/features/home/api/homeApi.ts`, `hooks/useHomeFeed.ts`, `components/*`
- `apps/mobile/src/features/home/__tests__/home-and-cards.test.tsx`

## 8. Implementation Requirements
- Re-tapping Tab 1 Home scrolls `ScrollView` smoothly to top and refetches stale feed.
- Use `expo-image` with disk caching + local category default artwork fallback (`defaultCoverKey` from `TASK-004`).
- Compose single combined `accessibilityLabel` per card (`"Sunrise Breathwork, Saturday 6:30 AM in Koregaon Park, hosted by Aarav M., Free, 6 of 10 spots filled"`), leaving trailing Bookmark icon separately focusable (`>= 48dp` hitSlop).

## 9. UI/UX Reference Requirements
- Exact match to `UI_UX_BRIEF §12.2` & `§13`: `20dp` card radius, `#F0F4F8` fill on white sheet, `1px` `#C4C5D7` border, `96dp` bottom clearance.
- Ensure Bookmark toggle accepts clean `onToggleSave` callback (optimistic backend save hooks cleanly in `TASK-043`).

## 10. API and Database Requirements
Consumes `GET /api/v1/discovery/home` passing active `neighborhoodId` (and ephemeral foreground coordinates ONLY if user opted in cleanly!).

## 11. Validation Rules
Handle missing `bio`/cost gracefully (`costType === 'FREE'` renders `"Free"` in `#0037B0`; `SHARED_VENUE` renders `"Est. ₹200 split"`).

## 12. Error Handling
On Home fetch failure: retain cached sections above an inline `"Couldn't refresh — Retry"` banner rather than blanking the screen.

## 13. Testing Requirements
- **RNTL + MSW** suite verifying all `5` `ActivityCard` variants match `<= 4` field cap & omit unjoined gates/star ratings, `SCR-HOME-01` empty radius CTAs (`Expand to 15 km` / `Create`), pull-to-refresh invalidation, and Tab 4 = `Inbox`.

## 14. Acceptance Criteria
1. Home Feed renders Pune sections smoothly over local synthetic seeded backend.
2. Changing Neighborhood via `SCR-EXP-03` immediately re-fetches Home scores cleanly.
3. Works offline cleanly with cached feed & `OfflineStatusBanner`.

## 15. Definition of Done
All `5` card variants + `SCR-HOME-01` RNTL/MSW suites pass; update `TASK-017` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement `Explore` full search list (`TASK-018`) or Mapbox view (`TASK-027`).
- Do NOT copy `Suggested People` Phase 2 card strip.

## 17. Completion Report
Report card variant components implemented, Home feed integration behavior, RNTL test summary, and `PROGRESS_LOG.md` update.
