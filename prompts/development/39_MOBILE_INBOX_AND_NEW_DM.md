# Development Prompt 39 — Mobile Unified Inbox (`SCR-MSG-01`) & New DM (`SCR-MSG-03`) (`TASK-033`)

## 1. Role
Act as a Senior React Native UI Engineer building EXTROLY's unified Inbox Tab 4 and Connection-only 1:1 DM picker.

## 2. Project Context
Inbox owns Tab 4 (`Home | Explore | Create | Inbox | Profile`) uniting `Activity Group Chats` (`Plan Groups`) and `Direct` 1:1 Connection chats, driving fast logistics coordination and reducing meet-up no-shows (`PRD §21`, `UI_UX_BRIEF §12.4`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.4 `SCR-MSG-01` & `SCR-MSG-03`, §19 #4)
- `docs/product/APP_FLOW.md` (§13 Messaging Journey #1–2)
- `docs/design/stitch_application_ui_redesign/` (`messages`, `new_message`, `new_chat_select_person`, `chat_empty_state`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-033`)

## 4. Objective
Implement Tab 4 `Inbox` (`SCR-MSG-01`), live unread tab-bar badge calculation, `New Direct Message` selector (`SCR-MSG-03`), and wire `Message` button inside `SCR-PPL-01`.

## 5. Exact Scope
- `app/(tabs)/inbox.tsx` (`SCR-MSG-01`):
  - Sticky white header: `"Inbox"` (`headline-sm`, fixing Stitch `"Messages"` label) + top-right Compose `IconButton` (`edit_square` -> `/chat/new`, `48dp` `hitSlop`).
  - `SearchBar` + `SegmentedTabPills` (`All (N) | Plan Groups | Direct`).
  - `ThreadRow` cards (`radius: 20dp`, `bg: #F0F4F8`, `1px` `#C4C5D7`): `48dp` circle Avatar (1:1) vs `48dp` `14dp`-rounded category photo/icon (Plan Group), bold unread Thread Title, latest snippet, `Space Mono` timestamp, `#1D4ED8` unread count pill, muted icon badge when `mutedUntil > now`.
  - BottomTabBar Slot 4 renders live summed `unreadCount` badge cleanly from TanStack Query `conversations` cache!
  - Empty Inbox state (`"Your plans and friends appear here"` -> `"Explore Pune plans"`).
  - Offline: reads cached recent threads cleanly under `OfflineStatusBanner`.
- `app/chat/new.tsx` (`SCR-MSG-03`): Search accepted mutual Connections, calm explainer `"Direct messages unlock after connecting through an activity"`, tapping Connection calls `POST /conversations/direct` -> replaces stack to `/chat/[threadId]`.
- Wire `Message` button in `SCR-PPL-01` (`app/people/[userId].tsx`) directly to `POST /conversations/direct` -> `/chat/[threadId]`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/(tabs)/_layout.tsx`, `inbox.tsx`, `app/people/[userId].tsx`, `src/shared/components/`, and Stitch `messages/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/app/(tabs)/inbox.tsx`, `_layout.tsx` (bind live Inbox unread count badge!)
- `apps/mobile/app/chat/new.tsx`
- `apps/mobile/app/people/[userId].tsx` (wire live `Message` action)
- `apps/mobile/src/features/messaging/api/messagingApi.ts`, `hooks/useConversations.ts`, `components/ThreadRow.tsx`
- `apps/mobile/src/features/messaging/__tests__/inbox.test.tsx`

## 8. Implementation Requirements
- Re-tapping Inbox Tab scrolls thread list cleanly to top.
- Apply `16dp` margins and `96dp` bottom clearance.
- Compose distinct color-independent unread announcement on each `ThreadRow` (`"Unread: 2 messages..."`).

## 9. UI/UX Reference Requirements
Omit Phase 2 `Message Requests` banner & Community Group Chats (`UI_UX_BRIEF §12.4`).

## 10. API and Database Requirements
Consumes `GET /conversations` & `POST /conversations/direct`.

## 11. Validation Rules
Handle empty search inside `All/Plan Groups/Direct` gracefully without clearing filter selection.

## 12. Error Handling
Preserve cached Inbox threads if refresh fails; `POST /conversations/direct` returning `403 NOT_CONNECTED` displays calm `"Connect first to start a direct chat"` toast.

## 13. Testing Requirements
- **RNTL + MSW** suite testing filter segmentation (`All` vs `Plan Groups` vs `Direct`), unread tab-bar badge aggregation, muted state indicator, empty Connection prompt on `New DM`, and offline cached rendering.

## 14. Acceptance Criteria
1. Tab 4 `Inbox` shows live unread badges, filters seamlessly, and launches threads cleanly.
2. `New DM` connects exclusively to mutual Connections.
3. Offline reads cached threads seamlessly.

## 15. Definition of Done
RNTL/MSW suite green, lint & TS clean; update `TASK-033` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT write Chat Room composer & Socket hook (`TASK-034`).

## 17. Completion Report
Report created Inbox & New DM files, verified Tab 4 unread integration, RNTL test summary, and `PROGRESS_LOG.md` update.
