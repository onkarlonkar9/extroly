# Development Prompt 28 — Mobile Participants, Host Approval Queue, Recap & My Activities (`TASK-022`)

## 1. Role
Act as a Senior React Native Product Engineer implementing missing-in-Stitch organizer workflows, private post-meetup feedback, and personal schedule tabs.

## 2. Project Context
Notice `UI_UX_BRIEF §21` flagged two critical **Missing Stitch Designs** required for peer organizing: the **Peer Host Pending Join Requests Queue (`SCR-ACT-02`)** (since Stitch `host_participant_management` depicts Phase 3 paid tickets `#EXP-9042`) and the **Host Mark Complete & Silent Attendance Toggle (`SCR-ACT-04`)**, alongside `SCR-PRO-02` `My Activities`.

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.3 `SCR-ACT-02`, `SCR-ACT-04`, §12.6 `SCR-PRO-02`, §13 `OrganizerDashboardCard`, §21 Missing Designs #1 & #3)
- `docs/product/APP_FLOW.md` (§10 Organizer Management Journey)
- `docs/design/stitch_application_ui_redesign/` (`participant_list`, `activity_completed`, `activity_feedback`, `my_activities`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-022`)

## 4. Objective
Build `SCR-ACT-02` (Confirmed Roster + Host Pending Join Requests Queue & Remove modal), `SCR-ACT-04` (Host Mark Complete silent toggles + Participant 3-pill Private Feedback + 1-tap `Connect`), and `SCR-PRO-02` (Tabbed `Upcoming | Created | Past` `My Activities`).

## 5. Exact Scope
- `app/activities/[id]/participants.tsx` (`SCR-ACT-02`):
  - Conditional `SegmentedTabPills` for Host (`Requests (N) | Confirmed (M)`) vs single clean `Confirmed Roster` for attendees.
  - **Host Request Queue Cards (`PendingRequestCard`):** `48dp` Avatar, Name, Neighborhood, `Shared Interests`, `Attended count`, italicized intro note, timestamp, side-by-side `Decline` (outline `SecondaryButton`) + `Approve` (`PrimaryButton`, scoped label `"Approve <Name>"`).
  - Confirmed `PersonRow` list (`Host` badge on creator; taps open `SCR-PPL-01` -> `/people/[userId]`); Host overflow `...` -> `Remove from plan` modal with mandatory reason (`Disruptive | Unresponsive | Duplicate | Other`), `Block`, `Report`.
- `app/activities/[id]/recap.tsx` (`SCR-ACT-04`):
  - Host Variant: `"Mark Plan Complete"` CTA + optional quiet `Attended / No-show` pill toggle per guest captioned clearly `"Private trust metric only — never shared publicly"`.
  - Attendee Variant: 3 binary/tri-pill questions (*Did it happen?*, *Matched description?*, *Welcoming group?*), `<= 250` optional note, urgent Report link, and Co-Participant `Connect` row shortcuts (**NO 5-star ratings!**).
- `app/profile/my-activities.tsx` (`SCR-PRO-02`): Merges 4 Stitch pages into 1 tabbed screen (`Upcoming | Created | Past`) using `<ActivityCard variant="organizerDashboard" />` highlighting pending request counts under `Created`, and wire embedded `My activities` section inside `SCR-PRO-01` (`TASK-015`).

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/activities/[id]/`, `app/(tabs)/profile.tsx`, `src/shared/components/ActivityCard.tsx`, and `activitiesApi.ts`.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/activities/[id]/participants.tsx`, `recap.tsx`
- `apps/mobile/app/profile/my-activities.tsx`
- `apps/mobile/app/(tabs)/profile.tsx` (connect live embedded My Activities preview)
- `apps/mobile/src/features/activities/components/PendingRequestCard.tsx`, `RemoveParticipantDialog.tsx`, `FeedbackForm.tsx`
- `apps/mobile/src/features/activities/__tests__/host-queue-recap.test.tsx`

## 8. Implementation Requirements
- Non-host users must never see pending requests tab or remove options.
- Handle concurrent `409 ACTIVITY_FULL` smoothly when Host taps Approve (`Toast` + refresh closing remaining requests).
- Keep all padding strictly `16dp`, cards `20dp` radius `#F0F4F8`, buttons `48dp` touch height.

## 9. UI/UX Reference Requirements
Do **NOT** clone Stitch `host_participant_management` (`₹1,457` payment tables) or public `4.9★` stars on `past_activities`. Follow bespoke layouts in `UI_UX_BRIEF §12.3`.

## 10. API and Database Requirements
Consumes `GET /participants`, `GET /activities/me`, `POST /approve`, `POST /reject`, `DELETE /participants/:userId`, `POST /complete`, `POST /feedback`.

## 11. Validation Rules
- Removal dialog disables Confirm until 1 reason selected.
- Feedback form requires `"Did it happen?"` before submit; optional note `<= 250` chars.

## 12. Error Handling
Preserve Feedback input & selections on offline/network Retry.

## 13. Testing Requirements
- **RNTL + MSW** suite testing Host Queue vs Participant role separation, Approve -> spot decrement + `409 FULL` alert, Remove reason dialog, Mark Complete silent disclaimer text, and `SCR-PRO-02` 3-tab empty states.

## 14. Acceptance Criteria
1. All `3` screens (`SCR-ACT-02`, `SCR-ACT-04`, `SCR-PRO-02`) complete & wired cleanly.
2. Zero paid ticketing or public star rating widgets present.
3. RNTL tests pass `100%`.

## 15. Definition of Done
Tests, lint & TS compile pass cleanly; update `TASK-022` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write Create/Edit wizard (`TASK-024/025`) or backend changes.

## 17. Completion Report
Report created Host Queue / Recap / My Activities screens, verified missing-Stitch design coverage, and RNTL test results.
