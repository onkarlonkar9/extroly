# Development Prompt 44 — Mobile Notifications Centre (`SCR-NOT-01`), Reminder Detail (`SCR-NOT-02`) & Deep Links (`TASK-038`)

## 1. Role
Act as a Senior React Native Product & Push Infrastructure Engineer implementing non-intrusive push onboarding, Notifications Centre, Reminder Detail, and resilient deep-link navigation.

## 2. Project Context
Notifications connect background push alerts to real-world follow-through (`SCR-NOT-01`, `SCR-NOT-02`). Push OS permissions **never** fire blindly on cold start—instead appearing lazily after a user's first Activity Join or Publish (`APP_FLOW §15`). Meanwhile, stale/expired push targets must fall back smoothly (`"This activity is no longer available"`) rather than crashing.

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.5 `SCR-NOT-01` & `SCR-NOT-02`, §19 #4 & #6)
- `docs/product/APP_FLOW.md` (§15 Notification Journey, §19.11 Transitions)
- `docs/design/stitch_application_ui_redesign/` (`notifications`, `notification_empty_state`, `activity_reminder_details`, `push_permission_explanation`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-038`)

## 4. Objective
Implement `SCR-NOT-01` Notifications Centre, `SCR-NOT-02` Activity Reminder Detail (**removing Stitch Phase 2 `#EXT-4821` QR check-in!**), lazy `PrePermissionModal` Push hook, Expo device token registration, and universal/custom deep-link routing (`authStore` unauthenticated resume).

## 5. Exact Scope
- `app/notifications/index.tsx` (`SCR-NOT-01`):
  - Back sticky bar (`-> Settings` gear right; **remove Stitch `explore/profile` wrong Bottom Tab Bar!**).
  - 4 filter chips (`All | Activities | Requests | Communities`) + `"Mark all read"`.
  - Grouped notification cards (`Today` / `Earlier`): unread cards highlight with `#F0F4F8`, `#1D4ED8` `8dp` dot, bold actor text, color-independent `"Unread"` label, `mono-sm` relative timestamps (`2h ago`).
  - Tap handler parses `deepLinkPath` cleanly + handles deleted/cancelled/blocked targets with friendly fallback toast (`"This plan is no longer available"`)!
- `app/notifications/reminder/[activityId].tsx` (`SCR-NOT-02`): `#8EE0FD` `"Starts in 2 hours"` banner, Activity summary + unlocked **Exact Meetup Gate**, `"Before you head out"` micro tips, CTAs `Get directions` (`SCR-ACT-03`), `Open Activity Chat` (`SCR-MSG-02`), and `Leave early` (`ConfirmDialog` warning `<2h`). **Omit `#EXT-4821` QR check-in code (`[Phase 2]`)!**
- `usePushAndDeepLinks.ts`: `expo-notifications` foreground listener (invalidates relevant TanStack Queries live + shows optional quiet toast!), tap handler (routing logged-in OR storing `pendingDeepLinkPath` into `authStore` if logged out!), plus lazy Push `PrePermissionModal` triggered automatically right after user's first successful `POST /join` or `POST /activities` Publish -> `POST /notifications/device-tokens`.
- Wire Home (`SCR-HOME-01`) Bell badge live to unread notification count!

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/index.tsx`, `authStore.ts`, `PrePermissionModal.tsx`, `app/activities/[id]/index.tsx`, and Stitch `notifications/code.html` + `activity_reminder_details/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/notifications/index.tsx`, `reminder/[activityId].tsx`
- `apps/mobile/src/features/notifications/api/notificationsApi.ts`, `hooks/*`, `components/NotificationRow.tsx`
- `apps/mobile/src/shared/hooks/usePushAndDeepLinks.ts`
- `apps/mobile/app/(tabs)/index.tsx` & `app/activities/create/preview.tsx` (bind lazy Push Pre-Prompt cleanly + unread Bell count!)
- `apps/mobile/src/features/notifications/__tests__/notifications-ui.test.tsx`

## 8. Implementation Requirements
- Validate `deepLinkPath` strictly via allowlist before routing (`never eval/blindly navigate arbitrary external URLs`).
- On Logout (`TASK-043`), export `unregisterPushToken` cleanly so `POST /auth/logout` deletes device token cleanly.

## 9. UI/UX Reference Requirements
Strict alignment with `UI_UX_BRIEF §12.5`: **NO bottom tab bar** on `SCR-NOT-01`, **NO `#EXT-4821` check-in code** on `SCR-NOT-02`.

## 10. API and Database Requirements
Consumes `GET /notifications`, `POST /read`, `/read-all`, `POST/DELETE /device-tokens`.

## 11. Validation Rules
Handle missing notification metadata or cancelled activity gracefully (redirect cleanly into `Cancelled` `SCR-ACT-01` state).

## 12. Error Handling
Permission denial keeps In-App `SCR-NOT-01` Notification Centre 100% functional silently with zero nag loops.

## 13. Testing Requirements
- **RNTL + MSW** tests verifying: lazy Push pre-prompt fires on first Join (and NOT on second Join), category tabs filter & `Mark all read`, `#EXT-4821` absent from `SCR-NOT-02`, unauthenticated deep-link stash + resume, and stale deleted-target fallback toast.

## 14. Acceptance Criteria
1. Push & in-app deep links route accurately across foreground, background, cold start, and logged-out sign-in resume.
2. All Notification screens render matching `UI_UX_BRIEF` cleanly.

## 15. Definition of Done
RNTL/MSW suite passes `100%`, lint & TS clean; update `TASK-038` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT build `SCR-SET-02` Notification Settings screen here (`TASK-043`).

## 17. Completion Report
Report created Notifications + Reminder screens, verified lazy pre-prompt & deep-link resume behavior, RNTL test outputs, and `PROGRESS_LOG.md` update.
