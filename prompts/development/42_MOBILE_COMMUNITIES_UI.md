# Development Prompt 42 — Mobile Communities Directory & Detail Landing (`TASK-036`)

## 1. Role
Act as a Senior React Native Product UI Engineer implementing Pune Seed Communities discovery (`SCR-COM-01`) and designing the missing-in-Stitch Community Detail Landing screen (`SCR-COM-02`).

## 2. Project Context
Audit findings (`UI_UX_BRIEF §21 Missing Design #4`) identified that Stitch `community_preview` was misnamed (actually Step 4 of a Phase 2 Create flow) and `communities/code.html` rendered the wrong `Groups` Bottom Tab Bar + `+ Create` button. MVP requires a clean pushed directory (`SCR-COM-01`) + unified Community Detail landing (`SCR-COM-02`) with `Plans | Members | Rules` tabs!

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.5 `SCR-COM-01` & `SCR-COM-02`, §19 #4–6, §21 Missing Design #4)
- `docs/product/APP_FLOW.md` (§14 Community Journey, §19.10 Transitions)
- `docs/design/stitch_application_ui_redesign/` (`communities`, `my_communities`, `community_activities`, `community_members`, `community_rules`, `join_community`, `leave_community`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-036`)

## 4. Objective
Implement `SCR-COM-01` (`app/communities/index.tsx`), `SCR-COM-02` (`app/communities/[id].tsx`), and wire Home/Explore/Profile community shortcuts cleanly.

## 5. Exact Scope
- `app/communities/index.tsx` (`SCR-COM-01`):
  - Illustrated Teal Hero (`208dp`) + Back button (**NO BottomTabBar, NO `+ Create Community` button in MVP!**).
  - SearchBar + `4`-col Category strip (`All`, `Sports`, `Outdoors`, `Learning`, etc.) + `Explore Seed | My Communities` `SegmentedTabPills`.
  - List of `<CommunityCard />` items (`Join` / `Joined` 1-tap toggle optimistic mutation + tap card -> `SCR-COM-02`).
- `app/communities/[id].tsx` (`SCR-COM-02` — Bespoke Landing Design):
  - Illustrated cover hero (`200dp`) + Back & Overflow `...` (`Leave Community` `ConfirmDialog`, `Report Community -> SCR-SAF-05`).
  - Overlapping `#FFFFFF` `28dp` sheet: Category badge, Name (`headline-lg`), `"Koregaon Park · 142 members"` (`mono-sm`), Organizer/Admin mini row (`-> SCR-PPL-01`), primary `"Join community"` / `"Joined · Alerts On"` button.
  - `3` clean interior `SegmentedTabPills`: **`Plans` | `Members` | `Rules`** (**hide Stitch Phase 2 `Posts` & `Community Chat` tabs!**).
    - `Plans`: Linked `<ActivityCard variant="exploreResult" />` list (`-> SCR-ACT-01`).
    - `Members`: `PersonRow` directory (`Admin` `#8EE0FD` pill, tap -> `SCR-PPL-01?sourceCommunityId=...`).
    - `Rules`: Clean `#F0F4F8` numbered guideline cards.
- Wire `Communities` strip on `SCR-HOME-01`, banner on `SCR-EXP-01`, and `Communities` stat tile on `SCR-PRO-01`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/index.tsx`, `explore.tsx`, `profile.tsx`, `src/shared/components/CommunityCard.tsx`, and Stitch `communities/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/communities/index.tsx`, `[id].tsx`
- `apps/mobile/src/features/communities/api/communitiesApi.ts`, `hooks/useCommunities.ts`, `components/*`
- `apps/mobile/app/(tabs)/index.tsx`, `explore.tsx`, `profile.tsx` (wire live links + Home quick Join toggle!)
- `apps/mobile/src/features/communities/__tests__/communities.test.tsx`

## 8. Implementation Requirements
- Invalidate Home strip, `['communities']`, and Profile stats counters atomically on Join/Leave.
- Tapping `"Explore Communities ->"` on `SCR-COM-01` empty `My Communities` switches smoothly back to `Explore Seed`.

## 9. UI/UX Reference Requirements
Follow `UI_UX_BRIEF §12.5` strictly: `16dp` margins, zero Tab Bar chrome on `/communities/*`, zero Phase 2 `Posts`/`Chat`/`+ Create` controls.

## 10. API and Database Requirements
Consumes `/api/v1/communities*` (`7` endpoints from `TASK-035`).

## 11. Validation Rules
Prevent sole `Admin` leave gracefully with `SOLE_ADMIN` notice if attempted.

## 12. Error Handling
Rollback optimistic Join/Leave toggle + show `"Retry"` toast on network fail; offline serves cached `My Communities` cleanly.

## 13. Testing Requirements
- **RNTL + MSW** suite checking: zero BottomTabBar or `+ Create` rendered on `SCR-COM-01`, `SCR-COM-02` interior tabs switch cleanly (`Plans/Members/Rules` only — no `Posts`/`Chat`), Join optimistic update & rollback, and `ConfirmDialog` on Leave.

## 14. Acceptance Criteria
1. Both Communities screens (`SCR-COM-01`, `SCR-COM-02`) render seamlessly matching `UI_UX_BRIEF`.
2. Community members link cleanly to `SCR-PPL-01` with `sourceCommunityId` preserved!
3. Linked upcoming activities navigate seamlessly to `SCR-ACT-01`.

## 15. Definition of Done
RNTL/MSW suite green, lint & TS clean; update `TASK-036` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement Self-Serve Create Community (`SCR-COM-03`), Posts Feed, or Community Chat (`[Phase 2]`).

## 17. Completion Report
Report created Communities UI, verified missing `SCR-COM-02` design compliance, Stitch overrides enforced, and RNTL test results.
