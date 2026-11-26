# Development Prompt 21 — Mobile Profile Hub & Edit Screens (`TASK-015`)

## 1. Role
Act as a Senior React Native UI Engineer building personal identity hubs and profile editing workflows aligned with `UI_UX_BRIEF §12.6`.

## 2. Project Context
Tab 5 (`Profile`) is the user's personal command center for stats, progressive profile completion (`40% -> 100%`), Saved/Safety shortcuts, and My Activities preview (`SCR-PRO-01`, `SCR-PRO-03`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.6 `SCR-PRO-01`, `SCR-PRO-03`, §19 #4)
- `docs/product/APP_FLOW.md` (§16 Profile and Settings Journey)
- `docs/design/stitch_application_ui_redesign/` (`profile`, `edit_profile`, `profile_completion`, `profile_preview`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-015`)

## 4. Objective
Implement Tab 5 `My Profile Hub` (`SCR-PRO-01`) and `Edit Profile & Preferences` (`SCR-PRO-03`) wired to live TanStack Query profile caches cleanly.

## 5. Exact Scope
- `app/(tabs)/profile.tsx` (`SCR-PRO-01`):
  - Illustrated teal sky banner (`160dp` scrimmed), left `EXTROLY` pill, right Settings gear (`route -> /settings`).
  - Overlapping `#FFFFFF` sheet (`-mt-24dp`, `28dp` top radius) + centered overlapping `80dp` Avatar + `28dp` camera badge (`ImagePickerCropModal`).
  - `3`-col Stats Grid (`Activities -> /profile/my-activities`, `Communities -> /communities?mine=true`, `Connections -> /connections`).
  - `Edit profile` `SecondaryButton` (`-> /profile/edit`).
  - Conditional `Profile Completion` progress card (`#00677F` fill bar) rendered **only** while `profileCompletionPct < 100` (tapping opens `/profile/edit` scrolled cleanly to optional preferences).
  - Quick navigation tiles: `Saved Plans` (`/saved`) & `Safety Centre` (`/safety`).
  - Embedded `My activities` segmented stub (`Upcoming | Created | Past` + `See all`) ready for `TASK-022` cards.
- `app/profile/edit.tsx` (`SCR-PRO-03`): Photo, Name, Bio, Interests (`>= 3`), Home Neighborhood/Radius (`SCR-EXP-03`), Group size, Comfort tags, Availability slots, dirty-edit Back confirmation (`ConfirmDialog`), and top-right `"Preview"` toggle showing exact public card appearance.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/profile.tsx`, `src/features/profile/`, `src/shared/components/`, and Stitch `profile/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/(tabs)/profile.tsx`
- `apps/mobile/app/profile/edit.tsx`
- `apps/mobile/src/features/profile/components/ProfileStatsGrid.tsx`, `CompletionProgressCard.tsx`, `PublicPreviewModal.tsx`
- `apps/mobile/src/features/profile/__tests__/profile-hub.test.tsx`

## 8. Implementation Requirements
- Explicitly maintain **`Inbox` in Tab 4** across the Profile tab (correcting Stitch `profile/code.html` `Groups` regression).
- Ensure offline read-only access renders cached profile smoothly without blocking view; disable `Save` / photo change politely when offline.

## 9. UI/UX Reference Requirements
Match `UI_UX_BRIEF §12.6` (`SCR-PRO-01`, `SCR-PRO-03`), `96dp` bottom scroll clearance above `BottomTabBar`, and `16dp` margins.

## 10. API and Database Requirements
Uses `GET /profiles/me`, `PATCH /profiles/me`, `PATCH /profiles/me/preferences`, `PUT /profiles/me/interests`, invalidating `['profile', 'me']` cleanly on mutation.

## 11. Validation Rules
Prevent saving Display Name `< 2` chars or selecting `< 3` interests (`Save` disabled with clear validation helper).

## 12. Error Handling
Rollback/preserve dirty form fields on API error + show non-destructive retry `ToastBanner`.

## 13. Testing Requirements
- **RNTL + MSW** suite verifying: Completion card hides at `100%`, `< 3` interests blocks Save, dirty Back triggers `ConfirmDialog`, Stats tiles trigger expected accessible announcements.

## 14. Acceptance Criteria
1. Profile Hub renders stats, completion progress, quick links, and Tab 4 `Inbox` cleanly.
2. Profile edits persist across reload and reflect live inside Public Preview card.
3. Works offline cleanly in read-only mode.

## 15. Definition of Done
RNTL tests pass `100%`, lint & TS clean; update `TASK-015` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT render Phase 2 Attendance Reliability scores, Collections, or Host Earnings tabs.
- Do NOT write backend endpoints (`TASK-013`).

## 17. Completion Report
Report created Profile screens, verified completion progress & cache invalidation behavior, RNTL test outputs, and `PROGRESS_LOG.md` update.
