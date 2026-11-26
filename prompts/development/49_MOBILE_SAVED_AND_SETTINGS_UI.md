# Development Prompt 49 — Mobile Saved Plans & Full Settings Suite (`TASK-043`)

## 1. Role
Act as a Senior React Native UI & Optimistic-State Engineer completing the final consumer MVP screens (`SCR-SAV-01` & `SCR-SET-01..04`) and global optimistic Bookmark toggles.

## 2. Project Context
Task `TASK-043` completes all `47` canonical MVP screens: wiring optimistic Bookmarks across the app (`SCR-SAV-01`), grouped Settings (`SCR-SET-01`), unified Notification Preferences (`SCR-SET-02` merging Stitch's split preference pages), Location & Privacy controls explicitly displaying `Background GPS: Always Off` (`SCR-SET-03`), and the App-Store/DPDP mandatory 2-step Account Deletion flow (`SCR-SET-04`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.2 `SCR-SAV-01`, §12.6 `SCR-SET-01..04`, §19 #5–9)
- `docs/product/APP_FLOW.md` (§16 Profile & Settings Journey, §19.12 Transitions)
- `docs/design/stitch_application_ui_redesign/` (`saved_activities`, `settings_home`, `notification_preferences`, `notification_settings`, `location_privacy`, `privacy_settings`, `delete_account`, `delete_confirmation`, `change_password`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-043`)

## 4. Objective
Build `useToggleSaveMutation` (optimistic cross-cache bookmark toggle + Undo toast), `SCR-SAV-01`, `SCR-SET-01` (+ Change Password & Logout), `SCR-SET-02`, `SCR-SET-03`, and `SCR-SET-04` (`DELETE /users/me` flow).

## 5. Exact Scope
- `useToggleSaveMutation.ts`: Updates `home`, `explore`, `activities/[id]`, and `saved` Query caches optimistically on bookmark tap, fires `"Saved"` / `"Removed — Undo"` `ToastBanner`, and rolls back cleanly on API error (`"Couldn't save — Retry"`). Wire cleanly onto `Home`, `Explore`, `Activity Detail`, and `Saved`.
- `app/saved/index.tsx` (`SCR-SAV-01`): `ActivityCard variant="savedBookmark"`, past/cancelled badges, Undo toast, `EmptyState` (`"Explore Pune plans"`).
- `app/settings/index.tsx` (`SCR-SET-01`): `#F6FAFE` background with 4 calm white `20dp` grouped cards: *(1) Notifications (`SCR-SET-02`), Location & Privacy (`SCR-SET-03`); (2) Verified Email badge, Change Password modal/sub-route; (3) Safety Centre, Community Guidelines, Help/FAQ, Terms & Privacy; (4) Logout (`ConfirmDialog` wiping tokens/caches & resetting to `SCR-AUTH-02` EVEN if offline!) & subtle Delete Account (`#BA1A1A`)*. **Omit Phase 2 `Appearance`, `Active Sessions`, & `Aadhaar` rows!**
- `notifications.tsx` (`SCR-SET-02`): OS Push disabled banner (`"Enable in Settings"`), unified category & email toggles + `Quiet Hours (11 PM – 7 AM)` switch with optimistic rollback on fail.
- `privacy.tsx` (`SCR-SET-03`): Home Neighborhood/Radius (`SCR-EXP-03`), Foreground GPS status + explicit **`"Background GPS: Always Off in MVP"`** trust lock, `Profile Visibility` toggle (`City Members` vs `Shared Co-Participants Only`), `Blocked Users` link (`SCR-SAF-04`).
- `delete-account.tsx` (`SCR-SET-04`): Step 1 `#FFDAD6` warning summarizing upcoming cancelled hosted plans + `14-day` purge + optional reason -> `"Continue"`; Step 2 current Password input -> `"Permanently delete account"` (`#BA1A1A`) -> clears SecureStore/Query cache cleanly -> `SCR-AUTH-02` toast `"Account deletion scheduled"`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/profile.tsx`, `index.tsx`, `explore.tsx`, `app/activities/[id]/index.tsx`, `authStore.ts`, `usePushAndDeepLinks.ts`, and Stitch `settings_home` / `delete_account`.

## 7. Files Expected to Create or Modify
- `apps/mobile/src/features/discovery/hooks/useToggleSaveMutation.ts`
- `apps/mobile/app/saved/index.tsx`
- `apps/mobile/app/settings/index.tsx`, `notifications.tsx`, `privacy.tsx`, `delete-account.tsx`, `change-password.tsx`
- Wire live Bookmark taps in `Home`, `Explore`, `Activity Detail`
- `apps/mobile/src/features/settings/__tests__/saved-settings.test.tsx`

## 8. Implementation Requirements
- Offline Logout MUST clear `expo-secure-store`, Zustand auth state, push token locally, and TanStack Query cache cleanly even if `POST /auth/logout` times out!
- Disable `Delete Account` offline with explicit `"Internet required to permanently delete account"` notice.

## 9. UI/UX Reference Requirements
Follow `UI_UX_BRIEF §12.6` (`SCR-SET-01..04`): `#F6FAFE` background + `#FFFFFF` grouped sections, `56dp` row heights, accessible `switch` roles bound tightly to labels.

## 10. API and Database Requirements
Consumes `/saved/*`, `/notifications/preferences`, `/profiles/me`, `/auth/change-password`, `/auth/logout`, `/users/me`.

## 11. Validation Rules
- `Change Password`: `newPassword >= 8` & `!== currentPassword`; `Delete Account`: password non-empty.

## 12. Error Handling
Roll back optimistic bookmark/preference switches cleanly on API error (`401`/`500`) surfacing actionable toast; wrong password on `SCR-SET-04` stays open showing inline `#BA1A1A` error.

## 13. Testing Requirements
- **RNTL + MSW** test suite verifying: Bookmark optimistic update + API fail rollback, `Settings` switches optimistic rollback, Offline Logout token wipe, Absence of Phase 2 `Appearance`/Aadhaar rows, and full 2-step `SCR-SET-04` Delete Account + wrong password error handling.

## 14. Acceptance Criteria
1. All `47` canonical MVP screens now complete end-to-end across mobile & backend!
2. Optimistic Save syncs seamlessly everywhere.
3. Settings, Privacy, Logout, and Account Deletion conform strictly to DPDP & Apple App Store requirements.

## 15. Definition of Done
RNTL/MSW suite passes `100%`, lint & TS clean; update `TASK-043` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT build `Appearance` Dark theme switcher (`[Phase 2]`), `Active Sessions` UI (`[Phase 2]`), or `Collections` (`[Phase 2]`).

## 17. Completion Report
Report Bookmark + Settings screens created, offline Logout & DPDP Delete test results, verification confirming all `47` MVP screens live, and `PROGRESS_LOG.md` update.
