# Development Prompt 47 — Mobile Safety Centre, Helplines, Blocks & Unified Report (`TASK-041`)

## 1. Role
Act as a Senior React Native Product UI Engineer implementing EXTROLY's India-first offline meetup safety suite (`SCR-SAF-01..06`).

## 2. Project Context
Every user profile, activity, community, and chat thread must keep reporting, blocking, the *Meet Safely Guide*, and one-tap **Pune & India Emergency Helplines (`112`, `100`, `1091`, `108`)** at most `2` taps away—even when offline! Notice `UI_UX_BRIEF §19` explicitly requires stripping Stitch Aadhaar `user_verification` links from `Safety Centre`.

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.6 `SCR-SAF-01..06`, §19 #5)
- `docs/product/APP_FLOW.md` (§17 Safety & Reporting Journey, §19.13 Transitions)
- `docs/design/stitch_application_ui_redesign/` (`safety_centre`, `meet_safely_guide`, `emergency_information`, `blocked_users`, `report_activity`, `report_reason`, `report_submitted`, `moderation_status`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-041`)

## 4. Objective
Implement all `6` Safety & Trust screens (`SCR-SAF-01..06`), wire `... -> Report` & `... -> Block` menus across `SCR-ACT-01`, `SCR-PPL-01`, `SCR-MSG-02`, and `SCR-COM-02`, and handle `ACCOUNT_SUSPENDED` lockout UI cleanly.

## 5. Exact Scope
- `app/safety/index.tsx` (`SCR-SAF-01`): `TopAppHeader` (`Settings -> /safety/privacy` / `/settings/privacy`), `#8EE0FD` Trust Hero (`"Real-world plans, built on trust"` + **`"Email Verified"`** pill — **REMOVE Aadhaar `ID Verified` & `user_verification` row!**), Red `#FFDAD6` Emergency Banner (`-> /safety/emergency`), Before You Meet card (`Meet Safely Guide`, `Safety Tips`), Report & Moderation card (`Report serious incident`, `Report member/plan`, `Moderation status`, `Blocked users`).
- `meet-safely.tsx` (`SCR-SAF-02`): 4 offline bundled rule cards (`Public spots`, `Share plans outside app`, `Keep chat in-app`, `Own commute`) + `"Emergency Helplines"` secondary link.
- `emergency.tsx` (`SCR-SAF-03`): Bundled **100% offline** helpline cards: **`112`** (All-in-One), **`100`** (Pune Police), **`1091`** (Women's Helpline), **`108`** (Ambulance) triggering OS `Linking.openURL('tel:...')` cleanly + `"Report offline incident"` button.
- `blocked-users.tsx` (`SCR-SAF-04`): List blocked profiles (`Avatar initials`, name, `blockedAt`), `"Unblock"` + `ConfirmDialog` explaining Connections stay disconnected.
- `report.tsx` (`SCR-SAF-05`): Consolidates `10` Stitch report HTMLs cleanly (`route params: targetType, targetId, targetLabel, reportedUserId?`). Step 1 radio reasons -> Step 2 details (`0/500`) + `"Also block this user"` toggle -> Step 3 Confirmation (`"Track in Moderation Status"` + `"Done"` auto-updating caches!). Emergency shortcut link shown immediately if `'OFFLINE_INCIDENT'` selected!
- `moderation-status.tsx` (`SCR-SAF-06`): Reporter status list (`Submitted`, `Under Review`, `Action Taken`, `Closed`).
- Wire `Report` / `Block` confirm hooks across `SCR-ACT-01`, `SCR-PPL-01`, `SCR-MSG-02`, `SCR-COM-02` cleanly + Account Suspended notice screen/dialog on `403 ACCOUNT_SUSPENDED`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/safety/`, `app/activities/[id]/index.tsx`, `app/people/[userId].tsx`, `app/chat/[threadId].tsx`, `app/communities/[id].tsx`, and Stitch `safety_centre/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/safety/index.tsx`, `meet-safely.tsx`, `emergency.tsx`, `blocked-users.tsx`, `report.tsx`, `moderation-status.tsx`
- `apps/mobile/src/features/safety/api/safetyApi.ts`, `hooks/useSafetyMutations.ts`, `components/*`
- Wire overflow `Block` / `Report` menus on existing `SCR-ACT-01`, `SCR-PPL-01`, `SCR-MSG-02`, `SCR-COM-02`
- `apps/mobile/src/features/safety/__tests__/safety-screens.test.tsx`

## 8. Implementation Requirements
- Keep `SCR-SAF-01`, `SCR-SAF-02`, and `SCR-SAF-03` completely functional **offline** (emergency helplines must never wait on network calls!).
- Optimistically hide reported activities/messages and remove blocked users from Home/Explore/Map/Inbox/Connections caches immediately upon API `201` success!

## 9. UI/UX Reference Requirements
Strict parity with `UI_UX_BRIEF §12.6` (`SCR-SAF-01..06`): `#FFDAD6` / `#BA1A1A` Emergency accents, `Space Mono 700` dialer numbers, `48dp` row touch areas, zero Aadhaar/PAN UI.

## 10. API and Database Requirements
Consumes `/api/v1/safety/*` (`POST /reports`, `GET /reports/me`, `POST/DELETE/GET /blocks`).

## 11. Validation Rules
Disable Step 1 `Next` until reason selected; enforce `details <= 500` chars; handle `409 ALREADY_REPORTED` calmly.

## 12. Error Handling
Preserve written report description across network failure + show `"Internet needed to submit report — Retry"` inline.

## 13. Testing Requirements
- **RNTL + MSW** suite testing: offline helpline rendering (`Linking.openURL('tel:1091')`), absence of `user_verification`/Aadhaar row on `SCR-SAF-01`, multi-step `SCR-SAF-05` report submission + `alsoBlock` cache eviction, and `SCR-SAF-04` unblock confirm dialog.

## 14. Acceptance Criteria
1. All `6` Safety screens complete & wired throughout app menus cleanly.
2. Emergency numbers & Meet Safely Guide load instantaneously offline.
3. Zero Aadhaar/KYC references anywhere in MVP safety flows.

## 15. Definition of Done
RNTL/MSW suite green, lint & TS pass; update `TASK-041` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement Ops admin moderation screens (`admin_dashboard` internal ops tool outside mobile scope) or Govt ID verification (`[Phase 3]`).

## 17. Completion Report
Report created Safety screens & cross-screen menu bindings, offline helpline test confirmation, Stitch overrides applied, and `PROGRESS_LOG.md` update.
