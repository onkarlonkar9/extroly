# Development Prompt 31 — Mobile Host Edit & Cancel Activity (`SCR-CRT-05`) (`TASK-025`)

## 1. Role
Act as a Senior React Native Product UI Engineer building the missing-in-Stitch Host Edit & Accountable Cancellation workflows.

## 2. Project Context
Stitch prototypes only include a minimal `change_meeting_point` view, lacking unified Host Edit (with attendee-impact alert modal) and Host Cancellation (with mandatory reason selection and `<4h` reliability warning) defined in `UI_UX_BRIEF §12.3 & §21 Missing Design #2`.

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.3 `SCR-CRT-05`, §21 Missing Design #2)
- `docs/product/APP_FLOW.md` (§10 Organizer Management Journey #4–5)
- `docs/design/stitch_application_ui_redesign/change_meeting_point/code.html`
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-025`)

## 4. Objective
Implement `SCR-CRT-05` (`app/activities/[id]/edit.tsx`) empowering hosts to safely update details/meetup points, adjust capacities (`>= joinedCount`), confirm participant notifications on schedule/venue edits, and cancel plans cleanly with mandatory reasons.

## 5. Exact Scope
- `app/activities/[id]/edit.tsx`:
  - Fetches live `GET /api/v1/activities/:id` on mount (redirecting cleanly back if `viewerRole !== 'HOST'`).
  - Displays `"X people already joined — schedule or venue changes notify everyone"` `#FEF3C7` callout when `joinedCount > 1`.
  - Pre-populated controls (`Title`, `Description`, `Meetup Gate` highlighted box, `Date/Time`, `Venue`, `Capacity` stepper clamped at `min = joinedCount`).
  - Save action detects if schedule/location changed with `joinedCount > 1`: opens Impact `ConfirmDialog` -> confirms `PATCH /activities/:id` (`confirmNotifyParticipants: true`).
  - Bottom Danger Zone (`24dp` buffer above destructive CTA): `"Cancel plan"` -> `CancelReasonSheet` (`Weather | Personal Emergency | Venue Unavailable | Low Turnout`, optional `240`-char message, `< 4h` late-cancel notice if applicable) -> `POST /activities/:id/cancel`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/activities/[id]/index.tsx`, `VenuePinPickerModal.tsx`, `CapacityStepper.tsx`, `activitiesApi.ts`, and `UI_UX_BRIEF §12.3 SCR-CRT-05`.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/activities/[id]/edit.tsx`
- `apps/mobile/src/features/activities/components/CancelReasonSheet.tsx`
- `apps/mobile/app/activities/[id]/index.tsx` (ensure Host `"Edit"` menu/button navigates here smoothly)
- `apps/mobile/src/features/activities/__tests__/edit-cancel-host.test.tsx`

## 8. Implementation Requirements
- Revalidate residential keyword blocklist symmetrically on edits.
- Invalidate Home, Explore, My Activities, Conversation inbox, and Activity Detail queries cleanly after save or cancel.

## 9. UI/UX Reference Requirements
Follow `UI_UX_BRIEF §12.3` `SCR-CRT-05`: `#FFDAD6` header icon + `#BA1A1A` `"Confirm cancellation"` `DestructiveButton` separated cleanly from safe edits.

## 10. API and Database Requirements
Consumes `PATCH /api/v1/activities/:id` & `POST /api/v1/activities/:id/cancel`.

## 11. Validation Rules
- Capacity stepper `-` disabled cleanly at `currentJoinedCount`.
- Cancel Sheet `"Confirm cancellation"` disabled until a mandatory `reason` is selected.

## 12. Error Handling
Handle `409 CONFIRM_IMPACT_REQUIRED` cleanly; disable Save & Cancel safely when offline.

## 13. Testing Requirements
- **RNTL + MSW** tests confirming: Capacity cannot decrement below `joinedCount`, editing time with `3` participants intercepts via Impact `ConfirmDialog`, Cancel dialog disables confirm until reason picked, non-host bounces cleanly.

## 14. Acceptance Criteria
1. Full Edit, Meetup Gate update, and Cancel workflows match `APP_FLOW §10` & `UI_UX_BRIEF §12.3`.
2. Notifications/system chat events propagate reliably to joined participants after save/cancel.

## 15. Definition of Done
RNTL/MSW suite passes `100%`, lint & TS clean; update `TASK-025` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write backend notification workers (`TASK-037`).

## 17. Completion Report
Report created Edit/Cancel components, verified impact confirmation & capacity clamping behavior, and RNTL test results.
