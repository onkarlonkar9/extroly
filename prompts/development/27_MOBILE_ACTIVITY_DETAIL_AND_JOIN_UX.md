# Development Prompt 27 — Mobile Activity Detail (`SCR-ACT-01`) & Directions (`SCR-ACT-03`) (`TASK-021`)

## 1. Role
Act as a Senior React Native Product UI Engineer crafting EXTROLY's centerpiece conditional Activity Detail screen and progressive meetup reveal UX.

## 2. Project Context
`SCR-ACT-01` dynamically adapts across `9` viewer/lifecycle states (`Open`, `Approval Required`, `Full`, `Joined`, `Pending`, `Host`, `Expired`, `Cancelled`, `Blocked`), unlocking `meetingPointInstructions`, `Directions` (`SCR-ACT-03`), and Activity Chat **strictly after confirmation** (`APP_FLOW §7.2`, `UI_UX_BRIEF §12.3`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.3 `SCR-ACT-01` & `SCR-ACT-03`, §19 #6–7)
- `docs/product/APP_FLOW.md` (§7 Activity Details Flow & 9-state Conditional Matrix, §9 Join Flow)
- `docs/design/stitch_application_ui_redesign/` (`activity_detail`, `activity_join_confirmation`, `request_to_join`, `join_success`, `activity_full`, `activity_cancelled`, `meeting_point`, `directions`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-021`)

## 4. Objective
Build `SCR-ACT-01` Activity Detail (`9`-state adaptive UI), pre-join `SafetyChecklistSheet` (`lifetimeJoinsCount < 3`), `RequestJoinSheet`, `409 Full` recovery modal, and gated `SCR-ACT-03` Directions & Meetup Gate screen.

## 5. Exact Scope
- `app/activities/[id]/index.tsx` (`SCR-ACT-01`):
  - Full-bleed category/cover hero (`288dp`) + Back, Bookmark, Share, `... Menu` (`Report`, `Meet Safely Guide`, `Emergency Info`, Host shortcuts) — `36dp` icons with `48dp` `hitSlop`.
  - Overlapping white sheet (`-24dp`, `28dp` top radius): status alert banner (`Cancelled reason` / `"You're going!"`), `AvatarStack` + `"6/10 going"` pill, Vibe badges (`<= 2`), Title (`headline-lg`), Schedule & Public Venue `#F0F4F8` box, **Conditional Meetup Gate Box** (Locked hint vs Unlocked `#8EE0FD` instructions + `Directions -> SCR-ACT-03`), Description + Cost note, **Host Trust Card (`Verified Email` + `"Hosted N plans"` — REMOVE Stitch `4.9★` stars!)**, Participants preview (`See all -> SCR-ACT-02`), optional Seed Community pill (`-> SCR-COM-02`), and adaptive `9`-state Sticky Bottom CTA Footer (`Join plan`, `Request to join`, `Activity Full` + `Browse similar` — **NO Waitlist `[Phase 2]`**, `Request pending` + `Withdraw`, `Open Activity Chat` + `Leave plan`, `Manage requests`, `Ended / Feedback`, `Cancelled`, and `Unavailable` for blocked/404!).
- `SafetyChecklistSheet.tsx`: Displays 4 India-first public safety rules (`lifetimeJoinsCount < 3` before instant join confirmation).
- `RequestJoinSheet.tsx`: Optional `<= 140`-char intro note modal -> `POST /join`.
- `app/activities/[id]/directions.tsx` (`SCR-ACT-03`): Mini Mapbox static/focused venue pin, exact gate box, `"Copy address"`, `"Open in Google/Apple Maps"` OS intent, redirecting safely to `SCR-ACT-01` if unconfirmed `403`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/activities/[id]/`, `src/shared/components/`, `home/` & `explore/` Query keys, and Stitch `activity_detail/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/activities/[id]/index.tsx`, `directions.tsx`
- `apps/mobile/src/features/activities/api/activitiesApi.ts`, `hooks/useActivityDetail.ts`, `components/SafetyChecklistSheet.tsx`, `RequestJoinSheet.tsx`, `MeetupGateCard.tsx`
- `apps/mobile/src/features/activities/__tests__/activity-detail.test.tsx`

## 8. Implementation Requirements
- Invalidate Home, Explore, Saved, and `activities/[id]` Queries cleanly on Join/Withdraw/Leave mutations.
- Handle `409 ACTIVITY_FULL` race errors cleanly without crashing: show `"The last spot was just claimed"` modal with `Save for later` + `Browse similar`.
- `Leave` confirmation warns calmly if `< 2 hours` before start.

## 9. UI/UX Reference Requirements
- Explicitly omit `4.9★` star rating (`activity_detail` line 251) and Waitlist CTAs (`activity_full`), per `UI_UX_BRIEF §19`.
- Follow exact `AvatarStack` (`-8dp` overlap, `2dp` white ring) + consolidated accessibility labels.

## 10. API and Database Requirements
Consumes `GET /activities/:id`, `POST /join`, `DELETE /requests/me`, `DELETE /leave`.

## 11. Validation Rules
Enforce `introNote <= 140` chars with `mono-sm` live counter inside `RequestJoinSheet`.

## 12. Error Handling
`404 / 403` renders clean `EmptyState` (`"This plan is unavailable"`) with `Explore Pune plans` CTA without leaking block reason.

## 13. Testing Requirements
- **RNTL + MSW** test suite verifying **all 9 conditional sticky-footer states**, `SafetyChecklistSheet` intercept when `lifetimeJoinsCount < 3` (bypassed when `>= 3`), `409 ACTIVITY_FULL` recovery dialog, `meetingPointInstructions` strictly hidden pre-join, and zero `★` star ratings rendered.

## 14. Acceptance Criteria
1. All `9` states render cleanly across `SCR-ACT-01`.
2. Join -> Unlock Meetup Box + Directions (`SCR-ACT-03`) works smoothly end-to-end.
3. Offline shows cached read-only details disabling Join/Leave cleanly.

## 15. Definition of Done
RNTL/MSW tests green, lint & TS pass; update `TASK-021` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT add QR/4-digit Check-In codes (`[Phase 2]`), Waitlists (`[Phase 2]`), or Paid Checkout (`[Phase 3]`).
- Do NOT write Host Queue/Recap (`TASK-022`) or Edit/Cancel (`TASK-025`) in this task.

## 17. Completion Report
Report implemented detail & directions screens, verified 9-state matrix test matrix, Stitch overrides enforced, and `PROGRESS_LOG.md` update.
