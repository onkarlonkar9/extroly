# Development Prompt 40 — Mobile Chat Room, Socket Client & Safety Banner (`TASK-034`)

## 1. Role
Act as a Senior React Native Real-Time Messaging Engineer building resilient plain-text Activity & 1:1 Chat Rooms (`SCR-MSG-02`).

## 2. Project Context
Activity Chats coordinate meetup arrival times on unpredictable Indian mobile 4G networks. Messages must show optimistic delivery (`Sending -> Sent`), preserve failed offline drafts visibly (`! Failed — Tap to retry` without duplicate creation on retry), resync missed messages cleanly on reconnect (`?afterMessageId`), and render the **Missing-in-Stitch Blocked-User-in-Group Safety Banner** (`APP_FLOW §13`, `UI_UX_BRIEF §12.4 & §21`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§12.4 `SCR-MSG-02`, §19 #3, §21 Missing Design #6)
- `docs/product/APP_FLOW.md` (§13 Messaging Journey #3–6, §19.9 Transitions)
- `docs/design/stitch_application_ui_redesign/` (`activity_chat`, `individual_chat`, `message_failed`, `mute_conversation`, `chat_empty_state`)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-034`)

## 4. Objective
Implement Socket.IO authenticated client hook + reconnect catch-up sync, `SCR-MSG-02` Chat Room (`Activity Group` & `1:1 Direct`), optimistic send/fail/retry, Mute sheet, Read-Only archived states, and Blocked-in-Group safety handling.

## 5. Exact Scope
- `useSocketConnection.ts` & `useChatRoomSocket.ts`: Manages Socket.IO `/realtime` connection cleanly when authenticated (`accessToken`), refreshes token safely on reconnect, emits `conversation:join` / `conversation:leave`, triggers `GET /messages?afterMessageId=<last>` automatically upon `connect` reconnect, updates TanStack Query message cache optimistically using stable `clientMessageId` UUID!
- `app/chat/[threadId].tsx` (`SCR-MSG-02`):
  - Header: Back -> Inbox, Title + Subtitle (`"Activity Chat · 6 joined"` `#00677F` OR `"Connected · Mutual: Badminton"`), `group` button (`SCR-ACT-02`) for Group Chats, `... Menu` (`Mute`, `Report Conversation`, `Block User`).
  - Conditional **Pinned Meetup Context Banner (`#8EE0FD`)** (`"Meetup: Vaishali Gate · Sun 9:30 AM"` -> `SCR-ACT-03` / `SCR-ACT-01`).
  - **Missing-in-Stitch Blocked-in-Group Safety Banner (`#FEF3C7`):** When shared Activity Chat contains blocked user(s) (`isHiddenBlockedUser`), display top calm notice `"A member you blocked is in this plan — their messages are hidden"` & collapse blocked bubbles cleanly (`"Hidden message from blocked user"`).
  - Inverted `FlatList`: `SYSTEM` centered pills, outgoing `#1D4ED8` & incoming `#F0F4F8` bubbles (`16dp` page margin — fixing Stitch `activity_chat` `px-5` drift!), inline `Sending / Sent / ! Failed — Tap to retry` using REST `POST .../messages` with same `clientMessageId`!
  - Composer: Plain-text input (`1–1,000` chars) + circular Cobalt `Send` (**NO photo/attachment button in MVP!**), replaced by Read-Only notice banner if cancelled/archived/locked.
- Wire `"Open Activity Chat"` in `SCR-ACT-01` & `SCR-PRO-02` cleanly to `/chat/[threadId]`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/app/chat/`, `messagingApi.ts`, `authStore.ts`, `app/activities/[id]/index.tsx`, and Stitch `activity_chat/code.html`.

## 7. Files Expected to Create or Modify
- `apps/mobile/src/features/messaging/hooks/useSocketConnection.ts`, `useChatMessages.ts`
- `apps/mobile/app/chat/[threadId].tsx`
- `apps/mobile/src/features/messaging/components/MessageBubble.tsx`, `PinnedMeetupBanner.tsx`, `BlockedGroupNotice.tsx`, `MuteDurationSheet.tsx`
- `apps/mobile/app/activities/[id]/index.tsx` (ensure `Open Activity Chat` links cleanly)
- `apps/mobile/src/features/messaging/__tests__/chat-room.test.tsx`

## 8. Implementation Requirements
- Cleanly tear down `conversation:leave` on unmount and reset unread count (`conversation:read` / `POST /read`) on opening/receiving in foreground!
- Preserve keyboard usability (`KeyboardAvoidingView` + inverted `FlatList`) so composer stays visible cleanly across iOS & Android.

## 9. UI/UX Reference Requirements
Follow `UI_UX_BRIEF §12.4` `SCR-MSG-02`: `16dp` margins (override Stitch `px-5`), **zero media attachment icons**, zero `"Seen"` read receipts.

## 10. API and Database Requirements
Integrates Socket.IO `/realtime` (`TASK-032`) + REST fallback `/messages`, `/read`, `/mute` (`TASK-031`).

## 11. Validation Rules
Disable `Send` button on empty/whitespace input or > `1,000` chars (show remaining char count once `> 800`).

## 12. Error Handling
Offline / WS timeout marks message `! Failed — Tap to retry` seamlessly preserving text; tap retries via REST `POST .../messages` using same `clientMessageId`!

## 13. Testing Requirements
- **RNTL + MSW + mocked Socket.IO** suite verifying: optimistic send -> timeout `! Failed` -> retry deduplicates by `clientMessageId`, reconnect fetches `?afterMessageId`, Pinned Meetup Banner tap navigation, Archived composer lock, Blocked-in-Group banner & collapsed bubble, and `0` attachment icons rendered.

## 14. Acceptance Criteria
1. Real-time messaging works seamlessly between two clients on local backend + recovers cleanly across airplane-mode toggles.
2. All safety banners, muted states, and delivery states verified cleanly.

## 15. Definition of Done
RNTL suite passes `100%`, live dual-device/emulator test passed, lint & TS clean; update `TASK-034` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement photo attachments, voice notes, reactions, or peer `"Seen"` ticks (`[Deferred / Excluded]`).

## 17. Completion Report
Report created Socket client & Chat Room files, reconnect/retry deduplication test output, Blocked Banner verification, and `PROGRESS_LOG.md` update.
