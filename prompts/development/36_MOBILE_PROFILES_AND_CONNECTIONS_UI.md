# Development Prompt 36 — Mobile Public Profile & Connections UI (`SCR-PPL-01`, `SCR-PPL-02`) (`TASK-030`)

## 1. Role
Act as a Senior React Native UI Engineer building friendship-first member profiles and connection management screens without swipe or dating clutter.

## 2. Project Context
Users discover potential friends organically inside activity rosters (`SCR-ACT-02`), community members (`SCR-COM-02`), and post-activity recaps (`SCR-ACT-04`), inspecting shared hobbies & mutual plans before connecting (`UI_UX_BRIEF §12.4`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.4 `SCR-PPL-01` & `SCR-PPL-02`, §19 Consistency)
- `docs/product/APP_FLOW.md` (§12 People Discovery Journey, §19.8 Transitions)
- `docs/design/stitch_application_ui_redesign/` (`person_profile`, `connection_profile`, `connections_list`, `connection_requests`, `shared_interests`, `mutual_activities`, `user_unavailable`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-030`)

## 4. Objective
Implement `Public Member Profile` (`SCR-PPL-01`) with Ocean Teal shared-interest highlights, privacy-limited mode, and blocked `User Unavailable` state, plus `Connections & Requests` (`SCR-PPL-02`).

## 5. Exact Scope
- `app/people/[userId].tsx` (`SCR-PPL-01`):
  - `#F6FAFE` header with `96dp` Avatar, Verified Email checkmark (no Aadhaar ID badge, **no `4.9★` stars, no DOB/email**), `"Baner, Pune"`.
  - `3`-stat strip (`Attended | Hosted | Mutual Plans`).
  - Overlapping white blocks: Bio, **Shared Interests** highlighted in `#8EE0FD` / `#00647B` (`"3 interests in common"`), neutral `#F0F4F8` remaining interests, `Mutual Activities` list, joined Communities.
  - Adaptive bottom CTA bar (`Connect` -> intro note modal if shared context -> `Request sent`; `Accept / Decline` if incoming; `Message` if Connected; hidden on `Privacy Limited`).
  - Overflow `...` -> `Remove Connection` (`ConfirmDialog`), `Block User`, `Report User`.
  - Conditional **Limited Profile** (`SHARED_CONTEXT_ONLY` with 0 shared context) & **`User Unavailable`** (`404` / blocked).
- `app/connections/index.tsx` (`SCR-PPL-02`): `SegmentedTabPills` (`Connections | Received (N) | Sent`), local search on Connections, `"Met at Badminton Doubles"` captions, `Accept / Decline` (silent removal!), `Withdraw` with undo toast, wire Tab 5 Profile `Connections` stat tile cleanly.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/profile.tsx`, `app/activities/[id]/participants.tsx` & `recap.tsx` (connect taps to `/people/[userId]`), `src/shared/components/`, and Stitch `person_profile/code.html` + `connections_list/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/people/[userId].tsx`
- `apps/mobile/app/connections/index.tsx`
- `apps/mobile/src/features/connections/api/connectionsApi.ts`, `hooks/useConnections.ts`, `components/ConnectNoteModal.tsx`
- `apps/mobile/src/features/connections/__tests__/connections-ui.test.tsx`

## 8. Implementation Requirements
- Pass `sourceActivityId` or `sourceCommunityId` query param when opening `SCR-PPL-01` from a plan/community so `POST /connections/requests` validates MVP shared context smoothly!
- Hide bottom tab bar on both pushed screens.

## 9. UI/UX Reference Requirements
Follow `UI_UX_BRIEF §12.4`: Shared interest chips `#8EE0FD` / `#00647B` (`4.58:1` AA contrast); never show swipe gestures or age/gender filtering.

## 10. API and Database Requirements
Consumes `GET /profiles/:userId` and `/connections/*` (`7` endpoints from `BACKEND_SCHEMA_API §11.5`).

## 11. Validation Rules
- `introNote <= 140` chars inside optional Connect modal.

## 12. Error Handling
Handle `COOLDOWN_ACTIVE` (`409`) or `NO_SHARED_CONTEXT` (`403`) calmly without exposing negative decline reasons.

## 13. Testing Requirements
- **RNTL + MSW** suite covering: `Connect -> Request Sent` transition, `Accept / Decline`, `#8EE0FD` shared interests highlights, `isLimited` view, `404` -> `"User Unavailable"`, and `Remove Connection` dialog warning that 1:1 DM locks.

## 14. Acceptance Criteria
1. All connection transitions (`Connect -> Accept -> Message`, `Decline`, `Withdraw`, `Remove`) work end-to-end.
2. Blocked & privacy-limited profiles never leak personal details.

## 15. Definition of Done
RNTL/MSW suite green, lint & TS pass; update `TASK-030` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT build global `People Search` or `Suggested People` (`[Phase 2]`).

## 17. Completion Report
Report created profile & connections UI, verified privacy-limited/blocked fallbacks, RNTL test results, and `PROGRESS_LOG.md` update.
