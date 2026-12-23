# EXTROLY — App Flow and User Journey Specification

> **Tagline:** *Create your own circle.*  
> **Document Path:** `docs/product/APP_FLOW.md`  
> **Status:** Draft v1.0 — Ready for Founder & Design Review  
> **Authoritative Baselines:** [PRD.md](PRD.md) (`Draft v1.0`), [TRD.md](../technical/TRD.md) (`Draft v1.0`), [Design Index](../design/README.md)  
> **Platform:** Android & iOS (React Native + Expo Router + Mapbox + Socket.IO)  
> **Initial Market:** Pune, India  
> **Prepared On:** November 26, 2026

---

## Table of Contents

1. [Document Overview](#1-document-overview)
2. [Application Navigation Architecture](#2-application-navigation-architecture)
3. [Authentication Journey](#3-authentication-journey)
4. [Onboarding Journey](#4-onboarding-journey)
5. [Home Journey](#5-home-journey)
6. [Explore Journey](#6-explore-journey)
7. [Activity Details Journey](#7-activity-details-journey)
8. [Activity Creation Journey](#8-activity-creation-journey)
9. [Join and Approval Journey](#9-join-and-approval-journey)
10. [Organizer Management Journey](#10-organizer-management-journey)
11. [Map Discovery Journey](#11-map-discovery-journey)
12. [People Discovery Journey](#12-people-discovery-journey)
13. [Messaging Journey](#13-messaging-journey)
14. [Community Journey](#14-community-journey)
15. [Notification Journey](#15-notification-journey)
16. [Profile and Settings Journey](#16-profile-and-settings-journey)
17. [Safety and Reporting Journey](#17-safety-and-reporting-journey)
18. [MVP Screen Inventory](#18-mvp-screen-inventory)
19. [Navigation Transition Tables](#19-navigation-transition-tables)
20. [Mermaid Diagrams](#20-mermaid-diagrams)
21. [UI States and Edge Cases](#21-ui-states-and-edge-cases)
22. [Stitch Reference Mapping](#22-stitch-reference-mapping)
23. [Open Questions](#23-open-questions)

---

## 1. Document Overview

### 1.1 Purpose
This document defines the complete screen navigation architecture, end-to-end user journeys, conditional interaction logic, edge-case handling, consolidated **MVP Screen Inventory**, **13 Navigation Transition Tables**, **10 Mermaid Flow Diagrams**, and a detailed audit of the **Stitch UI design archive** for **EXTROLY**.

It bridges [PRD.md](PRD.md) (what EXTROLY does and why) and [TRD.md](../technical/TRD.md) (how Expo Router, TanStack Query, Zustand, NestJS, PostGIS, Redis, Socket.IO, and Mapbox execute it), preparing the project for Prompt 04 (UI/UX Design Brief) and Prompt 05 (Backend Schema & API).

### 1.2 Baseline Alignment & Scope Discipline
- **MVP First:** All journeys prioritize MVP behavior. Phase 2 features (Spontaneous `"I'm Free"`, standalone People Search, self-serve Community Creation, Community Chat, Waitlists) and Phase 3 features (Paid Hosted Experiences, Friend Live Location Sharing / Ghost Mode) are explicitly tagged `[Phase 2]` or `[Phase 3]` wherever referenced.
- **Anti-Dating Architecture:** Zero swipe decks, zero romantic filters, and zero cold-DMing strangers. Connections emerge from shared real-world activities and communities.
- **Repository Note:** Root `README.md` does not yet exist in this greenfield workspace; `docs/product/PRD.md`, `docs/technical/TRD.md`, and `docs/design/README.md` serve as the authoritative reference set.

---

## 2. Application Navigation Architecture

### 2.1 Primary 5-Tab Navigation Shell
Per PRD Section 21 and TRD Section 5.1, the authenticated main shell uses an Expo Router tab bar with **five** primary destinations and **no extra primary tabs**:

| Position | Tab Label | Expo Router Route | Screen ID | Active State Behavior | Re-Tap Behavior |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Home** | `/(tabs)/index` | `SCR-HOME-01` | Filled Cobalt icon (`#0037B0`), bold label, bottom bar visible. | Scrolls Home feed to top and triggers background refresh if stale. |
| **2** | **Explore** | `/(tabs)/explore` | `SCR-EXP-01` / `SCR-EXP-02` | Filled Cobalt icon, bold label; preserves active `List \| Map` toggle state. | Resets scroll/map to top or clears focus from search input. |
| **3** | **Create** *(Center Action)* | Modal trigger -> `/activities/create/step-1` | `SCR-CRT-01` | Prominent circular Cobalt CTA (`+`); **intercepts tab press** to launch Create Wizard modal stack rather than switching to a blank tab. | N/A (opens modal wizard). |
| **4** | **Inbox** | `/(tabs)/inbox` | `SCR-MSG-01` | Filled Cobalt icon + live unread badge pill across Activity Chats & 1:1 DMs. | Scrolls thread list to top. |
| **5** | **Profile** | `/(tabs)/profile` | `SCR-PRO-01` | Filled Cobalt icon; shows personal hub, stats, My Activities, Saved, Connections, Communities, Safety, and Settings entry. | Scrolls Profile view to top. |

### 2.2 Navigation Behavior, Back Stack, Nested Routes & Modals
- **Root Auth Gate (`app/_layout.tsx`):**
  - Unauthenticated -> `(auth)` stack (`Splash -> Welcome -> Sign Up / Sign In`).
  - Authenticated + Email Unverified -> forced to `SCR-AUTH-04` (Email OTP).
  - Authenticated + Onboarding Incomplete (`interests < 3` or `neighborhood == null`) -> forced to `(onboarding)` 4-step stack.
  - Fully Onboarded -> `(tabs)` shell (`Home` default).
- **Tab History & Back Behavior:**
  - Each of the 4 navigable tabs (`Home`, `Explore`, `Inbox`, `Profile`) maintains its own shallow nested history or pushes detail routes onto the root stack **above** the tab bar so bottom tabs automatically hide inside focused workflows (Activity Detail, Create Wizard, Chat Room, Report Flow, Settings sub-pages).
  - **Android Hardware Back:** On a child screen -> pops one level back. Inside multi-step flows (Create Activity, Report Flow) -> steps backward cleanly (`Step 3 -> Step 2 -> Step 1`) without discarding form state; pressing Back on `Step 1` with unsaved edits shows a `"Discard draft?"` confirmation dialog. On `Explore`, `Inbox`, or `Profile` root tab -> returns to `Home` tab; pressing Back on `Home` exits/backgrounds the app.
- **Modal & Bottom-Sheet Usage Rules:**
  - **Use Bottom Sheets** for single-step contextual selections or confirmations that keep context visible: Explore Filters (`FilterSheet`), Sort Options (`SortSheet`), Map Activity Preview (`MapPreviewCard`), Pre-Permission Location/Push Rationale, Leave/Cancel Confirmation, Report Quick Actions, and Safety Tips Before First Join.
  - **Use Full-Screen Push/Modal Stacks** for multi-step or text-heavy tasks: Create Activity Wizard, Chat Room, Activity Detail, Edit Profile, Safety Centre, and Report Details.

---

## 3. Authentication Journey

### 3.1 Core Flows
1. **First-Time User (`Splash -> Welcome -> Sign Up -> Email OTP -> Onboarding`):**
   - `SCR-AUTH-01` (Splash) checks `expo-secure-store` for refresh token -> none found -> routes to `SCR-AUTH-02` (Welcome + 3 swipeable value slides: *Activity-First, Find Your People, Safe & Public*).
   - User taps `Get started` -> `SCR-AUTH-03` (Sign Up): enters Full Name, Email, Password (`>= 8` chars), Date of Birth, Pune Neighborhood, and accepts Terms/Privacy/Guidelines consent.
   - **Age Gate Check:** If calculated age `< 18`, block registration immediately and route to `SCR-AUTH-07` (`18+ Only Notice` per India DPDP Act 2023) without storing personal profile records.
   - If valid (`>= 18`), `POST /auth/register` sends a 6-digit Email OTP (`10-min` TTL) -> navigates to `SCR-AUTH-04` (Email OTP Verification).
   - User enters 6-digit OTP -> `POST /auth/verify-otp` marks email verified, receives JWT + SecureStore refresh token, and advances to Onboarding Step 1 (`SCR-ONB-01`).
2. **Returning User:**
   - `SCR-AUTH-01` finds refresh token -> silent refresh succeeds -> if onboarding complete, lands directly on `SCR-HOME-01` (Home) within target launch budget; if session expired/revoked, lands on `SCR-AUTH-05` (Sign In) with `"Session expired — please sign in again"` banner.
3. **Incomplete Onboarding:**
   - User verified email previously but closed app during Step 2 -> on login or splash bootstrap, backend profile status returns `onboardingCompleted: false` -> app resumes at the first incomplete onboarding step (`SCR-ONB-01..03`).
4. **Password Recovery (`Forgot -> OTP -> Reset -> Sign In`):**
   - On `SCR-AUTH-05`, user taps `Forgot password?` -> `SCR-AUTH-06` (Step 1: Enter email -> generic success regardless of email existence to prevent enumeration) -> Step 2: Enter 6-digit recovery OTP + new password -> revokes all prior sessions -> confirmation screen -> returns to `SCR-AUTH-05`.
5. **Error & Failure Paths:**
   - **Invalid Credentials:** Inline banner on `SCR-AUTH-05` (`"Incorrect email or password"`), password field preserved/focused, rate-limit warning after repeated failures (`429`).
   - **Verification Failure:** Wrong OTP shows remaining attempts (`4 left`); after 5 wrong attempts or 10-min expiry, clears OTP and highlights `Resend OTP` (`60s` cooldown timer).
   - **Network Failure:** Non-destructive inline alert preserving typed fields + `Retry` button.
   - **Logout:** Triggered from `SCR-SET-01` -> confirmation modal -> `POST /auth/logout` revokes session + clears `expo-secure-store` + clears TanStack Query cache + resets router to `SCR-AUTH-02` / `SCR-AUTH-05`.

---

## 4. Onboarding Journey

Per PRD Section 14.3, MVP compresses the 9-step Stitch setup wizard into **4 focused steps** (taking `< 2 minutes`) plus optional progressive completion later:

1. **Step 1 — Basics, Photo & Bio (`SCR-ONB-01`):**
   - Pre-filled Display Name from registration (editable).
   - Optional/recommended Profile Photo (`Take Photo` / `Choose from Gallery` + square crop; client compresses & EXIF-strips; uploads to R2; skippable with initials avatar fallback).
   - Optional short Bio (`<= 180` chars) with tap-to-append Pune prompt chips (`+ New to Pune`, `+ Weekend trekker`, `+ Board games`).
2. **Step 2 — Interests (`SCR-ONB-02`):**
   - Grid of curated Level-1 interest pills (*Sports & Fitness, Cafes & Food, Outdoors & Treks, Board Games, Art & Design, Books & Films, Wellness & Yoga, Music & Indie, Tech & Startups, Photography*).
   - **Required Minimum:** `Continue` activates only when `>= 3` interests are selected (powers deterministic Home recommendations).
3. **Step 3 — Neighborhood & Location Permission (`SCR-ONB-03`):**
   - Select Home Neighborhood in Pune (*Koregaon Park, Baner, Kothrud, Viman Nagar, Deccan, Aundh, Shivajinagar, Wakad, Kharadi, Pashan*) + discovery radius (`2 / 5 / 10 / 20 km`, default `5 km`).
   - Tapping `Use current neighborhood` opens **Educational Location Pre-Prompt Modal** (*"See nearby Pune plans — your exact address is never shared"*).
   - **Permission Granted:** Detects nearest Pune neighborhood via foreground `expo-location` and pre-selects it cleanly.
   - **Permission Denied:** Displays calm inline note (*"No problem — we'll use Kothrud, Pune. You can change this anytime."*) and keeps manual neighborhood selection active with zero nag loops.
4. **Step 4 — Profile Preview & Completion (`SCR-ONB-04`):**
   - Shows exact public card preview (confirming no email/DOB/GPS is shown).
   - Optional expandable `"Add comfort & availability preferences"` link (group size `2–4 / 5–10 / 10+`, tags like *Beginner friendly*, *Alcohol-free*, and weekday/weekend slots) OR direct `Finish & Explore Pune` CTA -> lands on `SCR-HOME-01`.
   - After landing on Home, non-intrusive Push Notification Pre-Prompt appears after first meaningful action (e.g., first Activity Join or Create) rather than crowding initial onboarding.

---

## 5. Home Journey

1. **Initial Load & Feed Structure (`SCR-HOME-01`):**
   - Sticky top header: `Pune · <Neighborhood>` selector pill (taps open `SCR-EXP-03` Neighborhood Picker), Search icon shortcut (focuses `SCR-EXP-01`), and Notifications Bell (`SCR-NOT-01` with unread badge dot).
   - Horizontal Category Quick Chips (`All`, `Sports`, `Cafes`, `Wellness`, `Outdoors`, `Board Games`, `Creative`) — tapping any chip routes directly to `SCR-EXP-01` pre-filtered to that category.
   - **Feed Carousels & Vertical List:**
     1. *Happening Today / Tonight* (time-urgent plans starting today).
     2. *Recommended for You* (rule-based deterministic score matching user's 3+ interests, neighborhood proximity, timing, spot proof, and host reliability).
     3. *Nearby Plans* (sorted by rounded distance from neighborhood/foreground point).
     4. *Trending in Pune* (high fill velocity with open spots).
     5. *Explore Pune Communities* strip (curated seed circles -> `See all` routes to `SCR-COM-01`, tapping card routes to `SCR-COM-02`).
     6. `[Phase 2]` *Suggested People* horizontal strip (excluded in MVP per anti-cold-browsing rule; people discovery happens via shared activities & communities).
2. **Card & Profile Interactions:**
   - Tapping an Activity Card -> navigates to `SCR-ACT-01` (Activity Detail).
   - Tapping the bookmark icon on a card -> optimistic TanStack Query toggle into `Saved Activities` (`SCR-SAV-01`) with instant undo toast.
   - Tapping a Host's avatar/name on a detail card -> opens `SCR-PPL-01` (Public Profile Preview).
3. **Feed States & Gestures:**
   - **Loading:** Shimmer skeleton matching card geometry.
   - **Pull-to-Refresh:** Standard native pull-down invalidates Home queries while preserving visible cards until fresh data resolves.
   - **Pagination:** Infinite cursor scroll on *Upcoming / Nearby* bottom section (`Pagination Spinner` at footer).
   - **Empty State:** If selected neighborhood/radius yields 0 upcoming plans -> shows friendly illustration, `"No plans within 5 km of <Neighborhood> yet"`, plus `Expand to 15 km` and `Create a plan` CTAs.
   - **Error State:** Inline error card with `Retry` CTA (preserving any cached cards above).
   - **Offline Behavior:** Persistent top banner (`"You're offline — showing cached Pune plans"`), disables Pull-to-Refresh spin lock gracefully, allows reading cached cards & opening cached details.

---

## 6. Explore Journey

**Primary Journey:** `Explore -> Search -> Filters -> Results -> Activity Details -> Join or Request to Join`

1. **Entry (`SCR-EXP-01`):**
   - Header displays `Explore Pune`, `Search` bar (`300ms` debounced query), `List | Map` segmented toggle (`SCR-EXP-01 <-> SCR-EXP-02`), and `Filters` button (with active filter count badge).
   - Quick filter chip bar underneath: `Sort`, `Category`, `Date`, `Distance`, `Free / Split`, `Vibe`.
2. **Search Behavior:**
   - Tapping Search bar reveals recent local searches (`SharedPreferences`/local non-PII) and matches against Title, Description, Venue Name, Neighborhood, Category, and Host Name.
   - Submitting or typing triggers `GET /api/v1/discovery/explore`.
3. **Filter Interaction & State Preservation:**
   - Tapping `Filters` opens the **Filter Bottom Sheet** containing:
     - *Category:* Multi-select chips.
     - *Date Window:* `Anytime | Today | Tonight | Tomorrow | This Weekend | Custom Date`.
     - *Distance:* `2 km | 5 km | 10 km | All Pune` (anchored to neighborhood or foreground GPS).
     - *Interests:* User's saved interests toggle (`Match my interests`).
     - *Cost Type (Informational MVP):* `All | Free Only | Shared / Venue Cost`.
     - *Vibe:* `Beginner friendly | Alcohol-free | Small circle (<= 6) | Instant Join`.
   - Live matching count previews inside sheet (`"Show 12 plans"`). Tapping `Apply` commits filter state; tapping `Clear all` resets to default city-wide upcoming view.
   - Tapping `Sort` opens **Sort Sheet** (`Recommended | Soonest | Nearest | Spots Filling Fast`).
4. **List <-> Map Sync & Back Behavior:**
   - Switching between `List` (`SCR-EXP-01`) and `Map` (`SCR-EXP-02`) preserves the exact search text and active filters cleanly via shared Zustand Explore-filter UI state.
   - Tapping a result opens `SCR-ACT-01` (Activity Detail); pressing **Back** returns to the exact scroll position, search string, and active filters on `SCR-EXP-01` (or selected pin on `SCR-EXP-02`).
5. **No Results & Search Errors:**
   - **No Results:** Shows active filter chips so user can tap individual chips to remove (`×`), a `Clear all filters` CTA, and a contextual `"Start this plan yourself"` CTA launching `SCR-CRT-01` pre-filled with the searched category/query.
   - **Search Error:** Non-blocking error card with `Retry` CTA without wiping typed search terms.

---

## 7. Activity Details Journey

**Screen:** `SCR-ACT-01` (Full-screen detail pushed above tab bar; bottom sticky action bar adapts dynamically to user state).

### 7.1 Anatomy of Activity Detail
- **Top Bar:** Back button, Bookmark (`Save`), Share (`Share intent` text/link in MVP; rich preview in Phase 2), Overflow menu (`Report Activity`, `Meet Safely Guide`, `Emergency Info`).
- **Hero & Overview:** Cover image (or category editorial illustration), Category badge, Vibe chips (`Beginner friendly`, `Alcohol-free`), Title, Informational Cost pill (`Free` or `Est. ₹200 court split at venue`), Spot counter (`6/10 going`).
- **Date, Time & Location:** Formatted IST date/time (`Sat, 28 Nov · 6:30 AM – 7:45 AM`), Neighborhood & Public Venue Name (`Osho Teerth Park, Koregaon Park · ~1.4 km`).
  - **Conditional Meetup Point Box:** If user is NOT confirmed/host -> shows locked banner (`"Exact meeting gate & directions unlock once your spot is confirmed"`). If Host or Confirmed Participant -> shows exact `meeting_point_instructions` + `Get Directions` button (`SCR-ACT-03`).
- **Host Card:** Avatar, Display Name, Host reliability summary (`"Hosted 12 plans"`), tap -> `SCR-PPL-01`.
- **Description & Rules:** Full description, skill level, and host guidelines.
- **Participants Preview:** Overlapping avatars + count + `See all` -> `SCR-ACT-02` (`Who's Joining`).
- **Activity Chat Entry:** Visible **only** to Host and Confirmed Participants (`Open Activity Chat` -> `SCR-MSG-02`).

### 7.2 Conditional Behavior Matrix (`SCR-ACT-01`)

| Condition | Sticky Bottom Bar / Primary CTA | Meetup Pin & Chat Access | Additional UI Behavior |
| :--- | :--- | :--- | :--- |
| **1. Available (`Open` rule, spots left)** | Primary `Join plan · <Cost>` | Hidden until join completes | Tapping opens instant confirmation (plus Safety Checklist sheet on first 3 lifetime joins). |
| **2. Available (`Approval required` rule, spots left)** | Primary `Request to join` | Hidden until host approves | Tapping opens Request Modal (optional 140-char note). |
| **3. Activity Full (`joined == max`)** | Disabled `Activity Full` + Secondary `Browse similar` | Hidden | Shows `Save for later` option (`[Phase 2]` switches to `Join Waitlist`). |
| **4. Activity Expired (`now > start + 30m` or `Completed`)** | Disabled `Activity Ended` (or `View Recap` / `Submit Feedback` if attendee) | Chat stays read-only (`72h` window) -> archived | Hidden from active Explore/Map; accessible via `My Activities -> Past` or deep link. |
| **5. Activity Cancelled** | Disabled `Cancelled by Host` + `Explore backup plans` | Chat switches to read-only notice banner (`24h`) | Displays host's cancellation reason prominently at top of screen. |
| **6. User Already Participating (`CONFIRMED`)** | `Open Activity Chat` (Primary) + `Leave plan` (Secondary/Menu) | **Unlocked:** Exact gate note, `Get Directions`, & Activity Chat | Shows `"You're going!"` confirmation badge. |
| **7. User Has Pending Request** | Disabled `Request Pending` + `Withdraw request` | Hidden | Displays submitted timestamp & `"Waiting for <Host> to review"`. |
| **8. Organizer Viewing Own Activity** | `Manage Requests (<N>)` / `View Participants` + `Edit Plan` | **Unlocked** | Top menu adds `Edit Activity`, `Change Meeting Point`, `Cancel Activity`, `Mark Complete` (once started). |
| **9. User Blocked by Organizer (or User Blocked Organizer)** | Screen blocked! API returns `403/404` -> renders `Activity Unavailable` state | Totally isolated | Activity never appears in feeds/search/map; direct deep link shows generic `"This plan is unavailable"` with `Explore Pune plans` CTA (never revealing who blocked whom). |

---

## 8. Activity Creation Journey

**Flow:** `Create (+) -> Step 1 Details -> Step 2 Schedule & Public Location -> Step 3 Participation & Rules -> Preview -> Publish`

1. **Step 1 — Details (`SCR-CRT-01`):**
   - *Required:* Title (`5–70` chars), Level-1 Category, Description (`20–800` chars), Join Rule (`Open to all` vs `Approval required`).
   - *Optional:* Subcategory, Cover Image (defaults to category editorial artwork if omitted; custom upload opens `ImagePicker -> Crop -> EXIF Strip -> R2 Presign`), Vibe Tags (`Beginner friendly`, `Alcohol-free`, `Pet friendly`).
   - **Draft Handling:** Auto-saves field values locally in Zustand draft store so accidental back/minimize doesn't lose text. Back with edits prompts `"Save draft or discard?"` (keep single local draft in MVP).
2. **Step 2 — Schedule & Public Location (`SCR-CRT-02`):**
   - *Required:* Date (`today` to `+60 days`), Start Time (`>= 30 mins` from current time), End Time (defaults to `+2 hours`, must be `> Start Time`), Pune Neighborhood, Public Venue Name, and Map Pin selection on mini-Mapbox picker.
   - *Optional:* Exact Meetup Point Note (`e.g., "Wait near Lane 2 Bamboo Gate"` — masked until join).
   - **Public-Venue Safety Rule:** Persistent warning banner (*"Public venues only — never enter a flat, PG, or private address"*). Validation flags obvious residential terms (`flat`, `bhk`, `apartment`, `my room`) and requires host acknowledgment or correction before advancing.
3. **Step 3 — Participation & Cost Info (`SCR-CRT-03`):**
   - *Required:* Max Participants (`2–30`, default `6`, Host counts as `1`), Skill Level (`All levels / Beginner / Intermediate / Advanced`), Cost Type (`Free` vs `Shared / Pay-at-Venue` with short numeric/note string e.g. `"₹200 shuttle split"`, zero in-app checkout).
   - *Optional:* Custom Participation Guidelines text (`<= 300` chars) and Community Association (if user belongs to/admins a seed community that allows member-linked plans).
4. **Preview & Publish (`SCR-CRT-04`):**
   - Renders exact participant-facing card & detail layout (`"Preview Mode — Not live yet"`), accurately showing `1/<max> spots` (Host counted!).
   - Tapping `Edit` jumps back preserving all inputs; tapping `Publish Plan`:
     - **Success:** Atomic backend publish creates Activity + Host Spot + Activity Group Chat -> shows confirmation modal (`"Your plan is live in Pune!"` + `View Plan` / `Share` / `Done -> My Activities`).
     - **Failure:** Network failure, validation error, or new-account rate-limit hit (`>= 1` active plan on `<7d` account) preserves full draft and shows clear actionable message (`Retry` or `"Finish or manage your active plan first"`).
5. **Editing & Cancellation Entry:** Accessed from `SCR-ACT-01` (Host view) or `SCR-PRO-02` (`My Activities -> Created`) -> opens `SCR-CRT-05`.

---

## 9. Join and Approval Journey

1. **Open Activity Join (`Instant`):**
   - User taps `Join plan` on `SCR-ACT-01` -> if lifetime joins `< 3`, presents `SCR-SAF-02` (`Pre-Join Safety Tips Sheet`: *Public venue, Tell a friend, Keep chat in-app, Own ride*) -> user taps `Got it, confirm spot` -> `POST /activities/:id/join`.
   - **Immediate Confirmation:** Spot reserved atomically -> navigates/expands **Join Success Sheet** (`"You're going!"`, `Open Activity Chat`, `Add/View Reminder`, `View Meetup Gate`).
   - **Race-Condition Full (`409 ACTIVITY_FULL`):** Shows `"That last spot was just taken"` modal with `Save for later` & `See similar plans` (never silently fails).
2. **Approval-Required Request:**
   - User taps `Request to join` -> modal prompts optional intro note (`<= 140` chars) + agreement to Activity Rules -> `POST /activities/:id/join` creates `PENDING` request (spot **not** deducted).
   - User sees `Request Pending` state on `SCR-ACT-01` and in `My Activities -> Joined`.
3. **Organizer Approval & Rejection Outcomes:**
   - **Approved:** Push + In-App Notification (`SCR-NOT-01`) -> tapping routes to `SCR-ACT-01` now unlocked with exact meetup pin & `Open Activity Chat` (`SCR-MSG-02`).
   - **Rejected (or Auto-Closed when Activity Fills/Starts):** Push/In-App polite notice (`"Spot wasn't confirmed — explore other Pune plans"`), never exposing personal rejection remarks unless host opted to pick a standard note.
4. **Participant Withdrawal (`Leave Activity`):**
   - Confirmed user taps `Leave plan` -> Confirmation Modal (`"Free up your spot?"` + optional quick reason; warns if `< 2 hours` before start) -> `DELETE /activities/:id/leave` -> frees spot immediately, removes user from Activity Chat, returns to `SCR-ACT-01` (or `My Activities`).
5. **Activity Cancellation & Completion:**
   - **Host Cancels:** Immediate Push + Notification + Activity Chat read-only notice -> tapping notification opens `SCR-ACT-01` in `Cancelled` state with `Find backup plans` CTA -> `SCR-EXP-01`.
   - **Activity Completes (`T+2h` after End Time):** Push prompt invites attendee to `SCR-ACT-04` (`Completed` screen) to submit private quality feedback and send 1-tap `Connect` requests to co-participants.

---

## 10. Organizer Management Journey

1. **Access Created Plans:** `Profile -> My Activities -> Created` (`SCR-PRO-02`) or Home/Activity detail `Manage Plan`. Displays pending request badge counts (`"2 pending"`).
2. **Review Join Requests (`SCR-ACT-02` — Host Tab):**
   - Host sees `Pending Requests` section above `Confirmed Participants`.
   - Inspects requester's preview (Avatar, Display Name, Neighborhood, Shared Interests, Bio, Intro Note, Attended count) -> taps `Approve` (atomically increments spot count & adds to Activity Chat; auto-closes remaining requests if `joined == max`) or `Decline` (silent/polite removal).
3. **Manage Participants (`SCR-ACT-02`):**
   - View full confirmed roster (`Host` + confirmed attendees).
   - **Remove Participant:** Host taps `... -> Remove from plan` on an attendee -> mandatory **Confirmation Dialog + Reason Selection** (*Disruptive behavior, Unresponsive, Duplicate spot, Other*) -> removes user, frees spot, revokes Activity Chat access, and notifies removed user calmly. (Host can also `Block` or `Report` directly.)
4. **Edit Activity (`SCR-CRT-05`):**
   - Non-breaking edits (description, cover, increasing max capacity) save immediately.
   - **Schedule / Venue Edits (with `>= 2` participants):** Prompts mandatory confirmation dialog (*"Editing time or venue will immediately alert all confirmed participants"*). Saving emits Push + In-App + System Chat message. Cannot lower capacity below current joined count.
5. **Cancel Activity (`SCR-CRT-05`):**
   - Tapping `Cancel Activity` opens **Destructive Confirmation Sheet** requiring cancellation reason (*Weather, Emergency, Venue closed, Low turnout*) + optional note to attendees; warns if `< 4 hours` before start (reliability policy). Confirming transitions state to `CANCELLED`, notifies all attendees/requesters, locks Activity Chat read-only (`24h`).
6. **Manage Activity Chat & Complete:** Host accesses `SCR-MSG-02` with Host badge, pinned meetup card shortcut (`Change meeting point`), and post-start `Mark Activity Completed` action (`SCR-ACT-04` with optional silent attendance toggles `Attended / No-show`).

---

## 11. Map Discovery Journey

### 11.1 Map User Flow (`SCR-EXP-02`)
1. **Open Map:** From `Explore` (`SCR-EXP-01`), user taps the `Map` pill toggle (or `"View on Map"` in Home/Activity Detail) -> mounts `@rnmapbox/maps` centered on Pune / user's selected neighborhood (`<= 1.5s` target).
2. **Permission Handling:**
   - If location permission has never been asked, map centers on selected Pune neighborhood immediately and shows a subtle non-blocking `"Near me"` GPS target button.
   - Tapping `"Near me"` triggers the **Location Pre-Prompt Modal** -> OS `While Using App` prompt -> if granted, flies camera to user's Pune area; if denied, stays smoothly usable centered on selected neighborhood with a quick toast (`"Showing plans around <Neighborhood>"`).
3. **Activity Markers & Clusters:**
   - Displays color-coded category pins (`Free · KP`, `₹150 · Baner`) and circular numeric cluster bubbles (`5`) using native Mapbox clustering.
   - Tapping a **cluster** smoothly zooms into that neighborhood cluster (or if pins overlap at max zoom, opens a compact multi-item bottom sheet).
   - Tapping a **single pin** highlights the pin and slides up the **Map Activity Preview Card** (`Title, Category, Neighborhood, Time, Host + Track Record, Cost, Spots x/y, Rounded Distance, View plan` CTA).
   - Tapping `View plan` opens `SCR-ACT-01`; pressing Back returns to the exact map zoom & selected pin.
4. **Search This Area & Filters:**
   - Panning `> 1.5 km` reveals a top floating `"Search this area"` pill; tapping executes `GET /api/v1/discovery/map` for the visible bounding box.
   - Tapping `Filters` or category chips updates pins live without leaving the map; tapping `List` toggles back to `SCR-EXP-01` keeping identical filters.
5. **Loading, Empty & Error Map States:**
   - *Loading:* Subtle top pill spinner (`"Updating area..."`) without wiping existing pins.
   - *Empty Map:* Floating card `"No upcoming plans in this area"` with `Zoom out to all Pune` or `Create a plan here` CTAs.
   - *Map Tile / Network Error:* Clean fallback banner: `"Map couldn't load — Switch to List View"` so discovery never breaks.

### 11.2 Location Privacy & Future Sharing Architecture
- **Default-Off & Separation:** Personal live-location sharing does **not exist in MVP**; OS GPS is off by default and requested only for foreground `"Near me"` centering. Every pin on `SCR-EXP-02` represents a **public venue** (`Osho Teerth Park`, `Vaishali`, etc.), never a user.
- **Approximate Precision:** Distances display rounded (`~1.5 km`), and exact meeting gate instructions remain masked on preview cards until join confirmation.
- **Phase 3 Personal Sharing Flow (Architecture-Ready Specification):**
  - `[Phase 3]` Users toggle **Share Location** inside a trusted Connection circle or active Activity via an opt-in sheet requiring: (1) Audience (`Selected Friends` or `Confirmed Activity Connections` — never public strangers), (2) Duration (`1h | 2h | Until Activity Ends`), and (3) One-tap **Ghost Mode** master toggle (`"Ghost Mode On — Invisible to all friends"`). Expiring sessions auto-terminate cleanly in Redis.

---

## 12. People Discovery Journey

> **MVP vs Phase 2 Boundary:** To prevent dating-app cold browsing in MVP, standalone global People Search (`[Phase 2]`) is deferred. In MVP, people discovery happens strictly through **shared Activity participants** and **joined Community members**.

1. **MVP Activity-Anchored Connection Journey (`Activity / Community -> View Profile -> Connect -> Pending -> Accept / Reject`):**
   - User taps a fellow attendee or host in `SCR-ACT-02` (Participants), `SCR-COM-02` (Community Members), or `SCR-ACT-04` (Post-Activity Recap) -> opens `SCR-PPL-01` (Public Profile).
   - `SCR-PPL-01` shows Display Name, Avatar, Neighborhood (approx), Bio, **Shared Interests** highlighted, **Mutual Activities** count, Attended/Hosted count, and connection status CTA:
     - *Not Connected:* `Connect` (sends Connection Request with optional short note) -> status changes to `Request Sent (Pending)`.
     - *Incoming Request:* `Accept` / `Decline` buttons.
     - *Connected:* `Message` (`SCR-MSG-02`), `Remove Connection` (inside overflow menu with confirmation).
   - Overflow menu on any profile: `Block User`, `Report User`.
   - **Private / Restricted Profile Behavior:** If user disabled profile visibility to non-co-participants in Privacy Settings (`SCR-SET-03`) and viewer doesn't share an active/past plan or connection, viewer sees minimal initials/name only (`"Limited profile"`); if blocked, sees `User Unavailable`.
2. **Managing Requests (`SCR-PPL-02`):**
   - Accessed via `Profile -> Connections` or Notification tap (`SCR-NOT-01`).
   - Tabs: `Connections` (list + search local connections + open 1:1 chat), `Received` (Accept / Decline cleanly without negative sender alert), `Sent` (Withdraw request).
3. **`[Phase 2]` Standalone Explore People:**
   - Adds `People` discovery entry from Explore (`Suggested People` + `People Search` by shared hobbies, neighborhood, and mutual plans—explicitly omitting gender/appearance filters).

---

## 13. Messaging Journey

1. **Inbox (`SCR-MSG-01` — Tab 4):**
   - Segmented pills: `All`, `Plan Groups` (Activity Chats), `Direct` (1:1 Connections).
   - Displays avatar/activity icon, title, last message snippet, timestamp, unread count badge, and muted icon.
   - Empty Inbox displays illustration + `Explore Pune plans` CTA.
2. **Entry Points into Chat (`SCR-MSG-02`):**
   - From **Inbox** thread list -> opens `SCR-MSG-02`.
   - From **Activity Detail** (`Open Activity Chat` for confirmed attendees/host) -> jumps directly into that Activity's group room.
   - From **Connection Profile** (`Message` button) or **New Message** (`SCR-MSG-03`, selecting an accepted Connection) -> opens/creates 1:1 thread.
3. **Activity Group Chat vs 1:1 Direct Chat (`SCR-MSG-02`):**
   - **Activity Group Chat:** Top pinned context bar displays `Venue Name · Date/Time` (tapping navigates back to `SCR-ACT-01`), participant count (`Tap for info -> SCR-ACT-02`), and system messages (`"Priya joined"`, `"Host changed meetup point"`).
   - **1:1 Direct Chat:** Allowed **only** between accepted Connections in MVP (`[Phase 2]` adds opt-in Message Requests). Header shows `"Mutual: <Latest shared plan>"`, `Mute`, `Block`, `Report Conversation`.
4. **Sending, Delivery States, Network Failure & Reconnection:**
   - Typing & pressing `Send` inserts message optimistically with `Sending` spinner -> Socket.IO `message:send` (`clientMessageId`) -> PostgreSQL persist -> `Sent` / `Delivered` state.
   - **Network Failure:** If Socket + REST fallback fail or user is offline, bubble stays visible locally with red `! Failed — Tap to retry` indicator (never silently lost).
   - **Reconnection:** When connectivity returns, Socket.IO reconnects and TanStack Query fetches `?after=<lastSeenId>` to fill any missed messages cleanly without duplicates.
5. **Blocked User Behavior in Chat:**
   - **1:1 Chat:** Blocking immediately locks the composer (`"You blocked this user — Unblock in Settings to message"` / blocked peer sees `"Message unavailable"`).
   - **Shared Activity Group Chat:** If two mutually blocked users happen to be in the same upcoming activity, the blocker sees a discrete banner and the blocked user's messages are collapsed/hidden (`"Hidden message from blocked user"`), and the blocked user cannot join future activities hosted by the blocker.
6. **Report Conversation:** Header overflow `Report Conversation` -> `SCR-SAF-05` captures recent message snapshot and routes to Moderation.

---

## 14. Community Journey

> **MVP vs Phase 2 Boundary:** MVP launches **Curated & Seed Pune Communities** (browse, search, join/leave, view linked activities). Self-serve user Community Creation, Community Posts feed, Community Group Chat, and Multi-Moderator tools roll out in **Phase 2**.

1. **Discover & Search (`SCR-COM-01`):**
   - Accessible from `Home -> Explore Communities -> See all`, `Explore -> Communities banner`, or `Profile -> My Communities`.
   - Category pills (*All, Sports, Outdoors, Learning, Creative, Cafes*) + keyword search across Pune communities (`KP Morning Runners`, `Pune Board Gamers`, `Pune Urban Sketchers`).
2. **View Community Details (`SCR-COM-02`):**
   - Displays cover, name, category, neighborhood focus, member count, community rules, admin host card, and **Upcoming Community Activities** list.
   - **Member Journey:** Tap `Join Community` -> instant join for open MVP communities (or `[Phase 2]` `Request to join` modal for approval-gated private communities) -> user appears in Members tab and receives opt-in notifications when new activities link to this community. Tap `... -> Leave Community` with confirmation dialog.
   - **Report Community:** Header `... -> Report Community` -> `SCR-SAF-05`.
3. **Owner & Moderator Journeys:**
   - **MVP (Seed / Approved Community Admins):** Can link their published Activities to the community (`Step 3` / `SCR-CRT-05`), manage community-linked events, and remove disruptive members (ops-assisted for new community creation via request form).
   - **`[Phase 2]` Self-Serve Community Creation & Management:**
     - Eligible user taps `+ Create Community` (`Details -> Category & Neighborhood -> Rules & Privacy [Open/Approval] -> Preview -> Publish`).
     - Community Owner/Moderators gain `Community Posts` (discussions/announcements), `Community Group Chat`, `Manage Members` (approve requests, assign/remove Co-Moderators, remove/ban members), and `Community Settings`.

---

## 15. Notification Journey

1. **Notification Centre (`SCR-NOT-01`):**
   - Accessed via top-right Bell icon on Home/Explore (badge shows unread count).
   - Category filter tabs: `All`, `Activities`, `Requests` (plus `Communities` events).
   - Unread items display subtle Ice/Cobalt tint dot; opening or tapping `Mark all read` updates read state.
2. **Push Permission Flow:**
   - Never asked blindly on cold app launch. Triggered via **Pre-Permission Rationale Modal** right after user's first Activity Join or Publish (*"Get 2-hour reminders and host updates so you never miss a plan"*). Denying keeps in-app notifications active silently.
3. **Preferences (`SCR-SET-02`):**
   - Per-category Push & Email toggles (`Activity Reminders`, `Join Requests & Approvals`, `Chat Messages`, `Connection Requests`, `Community Plans`) + quiet hours (`11:00 PM – 7:00 AM`).
4. **Notification Navigation & Deep Linking:**
   - Join Request (Host) -> `SCR-ACT-02` (Pending Requests tab).
   - Join Approved / Declined / Activity Updated / Cancelled -> `SCR-ACT-01`.
   - `T-24h` / `T-2h` Reminder -> `SCR-NOT-02` (Reminder Detail with quick `Directions`, `Chat`, or `Leave` actions).
   - New Message -> `SCR-MSG-02` (specific conversation).
   - Connection Request / Accepted -> `SCR-PPL-02` / `SCR-PPL-01`.
5. **Expired / Inaccessible Target Behavior:**
   - If user taps an old push/in-app notification for a deleted/cancelled/blocked activity or deactivated user -> app never crashes or hangs on a spinner; resolves cleanly to a contextual fallback (`"This activity is no longer available"` / `"Conversation unavailable"` with `Explore Pune plans` CTA).

---

## 16. Profile and Settings Journey

1. **Own Profile Hub (`SCR-PRO-01` — Tab 5):**
   - Avatar, Display Name, Pune Neighborhood, `Profile Completion` prompt card if `< 100%` (taps open missing preference fields), `Edit Profile` button (`SCR-PRO-03`).
   - Stat tiles: `Activities` -> `SCR-PRO-02`, `Communities` -> `SCR-COM-01 (Mine)`, `Connections` -> `SCR-PPL-02`.
   - Embedded preview of `Upcoming Activities`, quick shortcuts to `Saved Activities` (`SCR-SAV-01`) and `Safety Centre` (`SCR-SAF-01`), plus top-right gear icon -> `SCR-SET-01`.
2. **Public Profile View (`SCR-PPL-01`):** Reached via `Preview Public Profile` inside `SCR-PRO-03` or when tapping any other member's card. Masks email, DOB, and coordinates.
3. **Edit Profile & Preferences (`SCR-PRO-03`):**
   - Update photo (`ImagePicker -> Crop -> R2`), bio, Pune neighborhood, discovery radius, interests (enforcing `>= 3` minimum), and optional social/availability preferences.
4. **Settings Sub-Flows (`SCR-SET-01`):**
   - **Privacy & Location (`SCR-SET-03`):** Profile visibility toggle (visible to Pune members vs co-participants only), neighborhood/radius precision settings, Blocked Users (`SCR-SAF-04`).
   - **Notification Settings (`SCR-SET-02`):** Channel & category toggles.
   - **Account Security:** Change Password (requires current password; revokes other sessions), Email display (read-only verified).
   - **Help & Legal:** Safety Centre, Community Guidelines, FAQ, Contact Support, Terms & Privacy Policy.
   - **Logout:** Confirmation modal -> revokes token & wipes local state.
   - **Account Deletion (`SCR-SET-04`):** Mandatory DPDP & App Store self-serve flow: optional exit reason -> `"This will cancel upcoming hosted plans and erase personal data"` warning -> re-enter Password confirmation -> immediate soft-delete, sign-out, and 14-day hard-purge schedule (allowing support-assisted reversal inside 14 days only if flagged, or clean re-registration rules per policy).

---

## 17. Safety and Reporting Journey

1. **Safety Centre (`SCR-SAF-01`):** Accessible from Profile, Settings, and Activity Detail menu. Houses:
   - **Emergency Information (`SCR-SAF-03`):** 1-tap dialer links for **112** (National Emergency), **100** (Pune Police), **1091** (Women's Helpline), **108** (Ambulance).
   - **Meet Safely Guide (`SCR-SAF-02`):** 4 core offline rules + pre-join checklist.
   - **Priority Offline Incident Report** & **My Moderation Status (`SCR-SAF-06`)**.
   - **Blocked Users (`SCR-SAF-04`)** & **Privacy Controls (`SCR-SET-03`)**.
2. **Report Flow (`SCR-SAF-05` — Unified for User, Activity, Community, Conversation):**
   - Triggered from `... -> Report` on Profile, Activity Detail, Chat Header, or Community Detail.
   - Step 1: Select structured reason (*Safety / Physical Harm, Harassment / Unwanted Flirting, Private Residence Address, Fake Profile / Scam, Commercial Spam, Underage Suspected, Other*).
   - Step 2: Optional details (`<= 500` chars) + optional checkbox `"Also block this user"` (when reporting a user/host/message).
   - Submit -> immutable backend snapshot saved -> item auto-hidden from reporter -> **Report Submitted Confirmation** screen (`"Reviewed by Extroly Safety — status tracked in Safety Centre"`).
3. **Block & Unblock Flow:**
   - **Block:** Triggered from Profile, Chat, or Report screen -> Confirmation dialog explaining consequences -> `POST /safety/blocks` -> immediate bidirectional isolation across the platform.
   - **Unblock:** `Settings / Safety Centre -> Blocked Users` (`SCR-SAF-04`) -> tap `Unblock` + confirmation -> removes block (note: previously severed Connections are **not** automatically restored; user must re-connect intentionally).
4. **Account Suspension Behavior:**
   - If a user is suspended/banned by Moderation (`MODERATION_SUSPENDED`), active tokens are revoked via Redis `jti` + DB status -> next API call returns `403` -> app signs user out to an explanatory **Account Suspended / Restricted** status screen showing policy reason and Support appeal email (never allowing creation, joining, or messaging).

### 17.1 Bidirectional Block Effects Matrix

| Surface / Capability | Effect After User A Blocks User B (Immediate & Bidirectional) |
| :--- | :--- |
| **Home, Explore & EXTROLY Map** | Activities hosted by User B are hidden from User A (and vice versa). |
| **Profiles & People Search** | Viewing each other's profile (including via deep link) returns `User Unavailable`. |
| **Connections & Requests** | Any existing Connection or pending request between A and B is silently deleted immediately. |
| **Activity Joining** | User B cannot join any current or future activity hosted by User A (and vice versa). |
| **1:1 Direct Messaging** | Existing 1:1 thread locks read-only or hides from inbox; sending new DMs is blocked server-side (`403`). |
| **Shared Activity Group Chat** | If already co-enrolled in an active plan, User A sees a safety notice and User B's messages are hidden/collapsed on User A's client. |

---

## 18. MVP Screen Inventory

The **47 canonical MVP screens** below consolidate redundant Stitch prototypes (e.g., merging 4 My Activities tabs into 1 tabbed screen and reusing shared modals/bottom sheets) so a solo developer can build cleanly with zero bloat.

> **Reusable Overlays (Shared Across Screens, Not Separate Routes):** `FilterBottomSheet`, `SortBottomSheet`, `PrePermissionModal`, `ConfirmDialog`, `ImagePickerCropModal`, `SafetyChecklistSheet`, `OfflineStatusBanner`, `ToastBanner`.

### 18.1 Auth & Onboarding Screens (11)

| Screen ID | Screen Name | Module | Entry Point | Main Action | Secondary Actions | Exit Routes | Required Data | States | Permissions | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SCR-AUTH-01` | Splash & Session Bootstrap | Auth | App cold launch | Validate token & route user | Retry if bootstrap timeout | `SCR-AUTH-02`, `SCR-AUTH-04`, `SCR-ONB-01`, `SCR-HOME-01` | Local refresh token, `/auth/me` status | Loading, Error/Retry | None | **MVP** |
| `SCR-AUTH-02` | Welcome & Value Slides | Onboarding | `SCR-AUTH-01` (unauth), Logout | Tap `Get started` | Swipe 3 slides, `Skip`, `Sign in` | `SCR-AUTH-03`, `SCR-AUTH-05` | Static local slide copy/art | Initial | None | **MVP** |
| `SCR-AUTH-03` | Sign Up | Auth | `SCR-AUTH-02`, `SCR-AUTH-05` | Submit registration form | View Terms/Privacy links, switch to Sign In | `SCR-AUTH-04`, `SCR-AUTH-07`, `SCR-AUTH-05` | Neighborhood list | Initial, Validation Error, Submitting, Network Error | None | **MVP** |
| `SCR-AUTH-04` | Email OTP Verification | Auth | `SCR-AUTH-03`, unverified `SCR-AUTH-05` | Verify 6-digit email OTP | `Resend OTP` (60s timer), change email | `SCR-ONB-01`, `SCR-HOME-01`, `SCR-AUTH-03` | Masked email, OTP TTL | Initial, Loading, Invalid/Expired Error, Rate-limited | None | **MVP** |
| `SCR-AUTH-05` | Sign In | Auth | `SCR-AUTH-02`, `SCR-AUTH-03`, session expiry | Login with email & password | `Forgot password?`, switch to Sign Up | `SCR-HOME-01`, `SCR-ONB-01`, `SCR-AUTH-04`, `SCR-AUTH-06` | Session expiry banner flag | Initial, Loading, Invalid Creds, Suspended, Error | None | **MVP** |
| `SCR-AUTH-06` | Forgot & Reset Password | Auth | `SCR-AUTH-05` | Send recovery OTP & set new password | `Resend OTP`, Back to Sign In | `SCR-AUTH-05` | Email string | Step 1/Step 2, Loading, Success, Error | None | **MVP** |
| `SCR-AUTH-07` | Under-18 Age Restriction Notice | Auth/Safety | `SCR-AUTH-03` when `age < 18` | Acknowledge & close | View Privacy Policy link | `SCR-AUTH-02` | Policy copy | Restricted-access | None | **MVP** |
| `SCR-ONB-01` | Setup Step 1 — Basics & Photo | Onboarding | `SCR-AUTH-04`, incomplete resume | Save name, photo & bio | Add bio prompt chips, crop photo, skip photo | `SCR-ONB-02` | User name, R2 presign URL | Initial, Uploading, Upload Error, Success | Camera/Gallery (optional) | **MVP** |
| `SCR-ONB-02` | Setup Step 2 — Interests | Onboarding | `SCR-ONB-01` | Select `>= 3` interests & continue | Search/scroll category groups | `SCR-ONB-03`, Back | Master interest taxonomy | Loading, Initial, Validation (`<3`), Error | None | **MVP** |
| `SCR-ONB-03` | Setup Step 3 — Pune Neighborhood | Onboarding | `SCR-ONB-02` | Select locality & radius | Tap `Use current neighborhood` (Pre-Prompt) | `SCR-ONB-04`, Back | Pune neighborhood catalog | Initial, Locating, Permission Denied, Error | Location When-In-Use (optional) | **MVP** |
| `SCR-ONB-04` | Setup Step 4 — Preview & Finish | Onboarding | `SCR-ONB-03` | Complete setup -> Home | Optional social/availability prefs drawer, Edit | `SCR-HOME-01`, `SCR-ONB-01..03` | Draft profile summary | Initial, Submitting, Error | None | **MVP** |

### 18.2 Home, Explore & Map Screens (5)

| Screen ID | Screen Name | Module | Entry Point | Main Action | Secondary Actions | Exit Routes | Required Data | States | Permissions | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SCR-HOME-01` | Home Feed | Home | Tab 1, Onboarding finish | Browse & open activity cards | Switch neighborhood, tap category chip, Save bookmark, see Communities | `SCR-ACT-01`, `SCR-EXP-01`, `SCR-EXP-03`, `SCR-NOT-01`, `SCR-COM-01`, `SCR-COM-02` | Home scored sections, unread count | Loading, Populated, Empty, Error, Offline | Optional Foreground Location | **MVP** |
| `SCR-EXP-01` | Explore — List & Search | Explore | Tab 2, Home chip/`See all` | Search, filter & open activities | Open Filter/Sort sheets, toggle to Map, clear chips, Save | `SCR-ACT-01`, `SCR-EXP-02`, `SCR-CRT-01` | Paginated Explore activities, filter state | Loading, Populated, Empty, Error, Offline | Optional Foreground Location | **MVP** |
| `SCR-EXP-02` | Explore — EXTROLY Map | Map | `SCR-EXP-01` toggle, `View on Map` | Pan/tap activity pins & preview card | Tap cluster, `Search this area`, Filters, `Near me`, toggle List | `SCR-ACT-01`, `SCR-EXP-01`, `SCR-CRT-01` | Mapbox viewport pins/clusters, active filters | Loading, Populated, Empty, Map Error fallback, Permission Denied | Optional Foreground Location | **MVP** |
| `SCR-EXP-03` | Pune Neighborhood Picker | Location | Home/Explore header locality pill | Select active discovery neighborhood | Adjust radius (`2/5/10/20 km`), use GPS detect | Calling screen (`SCR-HOME-01`/`SCR-EXP-01`) | Pune neighborhood list | Initial, Locating, Denied | Optional Foreground Location | **MVP** |
| `SCR-SAV-01` | Saved Activities | Profile | `SCR-PRO-01` | Open saved plan | Unsave item, browse Explore if empty | `SCR-ACT-01`, `SCR-EXP-01` | Bookmarked activity summaries | Loading, Populated, Empty, Error, Offline | None | **MVP** |

### 18.3 Activities, Creation & Management Screens (9)

| Screen ID | Screen Name | Module | Entry Point | Main Action | Secondary Actions | Exit Routes | Required Data | States | Permissions | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SCR-ACT-01` | Activity Detail | Activities | Any activity card, deep link, notification | `Join` / `Request` / `Open Chat` / `Manage` | Save, Share, Leave, View Participants, Directions, Report, Safety Tips | `SCR-ACT-02`, `SCR-ACT-03`, `SCR-MSG-02`, `SCR-PPL-01`, `SCR-CRT-05`, `SCR-SAF-05`, `SCR-ACT-04` | Activity full DTO, viewer status, conditional meetup note | Loading, Available, Full, Pending, Joined, Host, Expired, Cancelled, Blocked/Unavailable | None | **MVP** |
| `SCR-ACT-02` | Participants & Join Requests | Activities | `SCR-ACT-01`, Notification | View roster; (Host) Approve/Reject requests | View attendee profile, (Host) Remove/Block participant | `SCR-PPL-01`, `SCR-ACT-01` | Confirmed list + (Host only) pending requests | Loading, Populated, Empty requests, Action Error | None | **MVP** |
| `SCR-ACT-03` | Directions & Meeting Point | Map/Activities | `SCR-ACT-01` (confirmed/host only), `SCR-NOT-02` | Open Google/Apple Maps navigation | Copy venue address, read gate instructions | External Maps app, Back to `SCR-ACT-01` | Exact `meeting_point`, venue lat/lng, address | Loaded, Restricted (403 redirect) | None | **MVP** |
| `SCR-ACT-04` | Activity Completed & Feedback | Activities | Post-activity push (`T+2h`), Host `Mark Complete`, Past list | Submit private feedback / mark complete | Send 1-tap `Connect` to co-participants, report serious issue | `SCR-PPL-01`, `SCR-SAF-05`, `SCR-HOME-01` | Co-participant list, completion status | Initial, Submitting, Submitted, Error | None | **MVP** |
| `SCR-CRT-01` | Create Step 1 — Details | Activities | Tab 3 (`+`), empty Explore CTA | Enter title, category, desc, join rule | Upload/crop cover image, add vibe tags, discard draft | `SCR-CRT-02`, Close | Category taxonomy, Zustand draft | Initial, Uploading, Validation Error | Camera/Gallery (optional) | **MVP** |
| `SCR-CRT-02` | Create Step 2 — Schedule & Venue | Activities | `SCR-CRT-01` | Pick date/time & public venue pin | Pin on mini-map, add meetup gate note | `SCR-CRT-03`, `SCR-CRT-01` | Pune venues/Mapbox geocoder, draft | Initial, Residential Warning, Validation Error | Optional Location | **MVP** |
| `SCR-CRT-03` | Create Step 3 — Capacity & Cost | Activities | `SCR-CRT-02` | Set spots (`2–30`), skill & cost info | Link seed community (if eligible), add rules | `SCR-CRT-04`, `SCR-CRT-02` | User communities, draft | Initial, Validation Error | None | **MVP** |
| `SCR-CRT-04` | Create Preview & Publish | Activities | `SCR-CRT-03` | `Publish Plan` | Jump back to edit any step | `SCR-ACT-01`, `SCR-PRO-02`, `SCR-CRT-01..03` | Full draft preview (`1/N spots`) | Preview, Publishing, Rate-Limit/Error | None | **MVP** |
| `SCR-CRT-05` | Edit / Cancel Activity (Host) | Activities | `SCR-ACT-01` (Host), `SCR-PRO-02` | Save edits (with alert confirmation) or Cancel activity | Edit meetup gate note, adjust capacity (`>= joined`) | `SCR-ACT-01`, `SCR-PRO-02` | Existing activity DTO + joined count | Initial, Confirm Impact, Saving, Error | None | **MVP** |

### 18.4 People, Connections & Messaging Screens (5)

| Screen ID | Screen Name | Module | Entry Point | Main Action | Secondary Actions | Exit Routes | Required Data | States | Permissions | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SCR-PPL-01` | Public Member Profile | People | `SCR-ACT-01`, `SCR-ACT-02`, `SCR-COM-02`, `SCR-PPL-02` | `Connect` / `Accept` / `Message` | Remove connection, `Block`, `Report` | `SCR-MSG-02`, `SCR-SAF-05`, Back | Public profile DTO, shared interests, mutual count, block/conn state | Loading, Populated, Limited/Private, Blocked/Unavailable | None | **MVP** |
| `SCR-PPL-02` | Connections & Requests | People | `SCR-PRO-01`, Notification | Accept/Reject requests, open Connection | Search local connections, Remove connection | `SCR-PPL-01`, `SCR-MSG-02` | Connections list, received/sent requests | Loading, Populated, Empty, Error | None | **MVP** |
| `SCR-MSG-01` | Inbox | Messaging | Tab 4 | Open Activity Group or 1:1 thread | Filter (`All / Plan Groups / Direct`), Start 1:1 DM | `SCR-MSG-02`, `SCR-MSG-03`, `SCR-EXP-01` | Paginated conversation summaries + unread counts | Loading, Populated, Empty, Error, Offline | None | **MVP** |
| `SCR-MSG-02` | Chat Room (Group / 1:1) | Messaging | `SCR-MSG-01`, `SCR-ACT-01`, `SCR-PPL-01` | Send text messages (`<= 1,000` chars) | Tap pinned meetup bar, Mute, Retry failed msg, Block/Report | `SCR-ACT-01`, `SCR-ACT-02`, `SCR-PPL-01`, `SCR-SAF-05` | Conversation metadata, cursor messages, socket status | Loading, Active, Empty, Read-Only/Archived, Blocked, Reconnecting/Failed | None | **MVP** |
| `SCR-MSG-03` | New Direct Message | Messaging | `SCR-MSG-01` compose icon | Select accepted Connection to message | Search connections list | `SCR-MSG-02`, `SCR-EXP-01` | Accepted connections list | Loading, Populated, Empty (no connections yet) | None | **MVP** |

### 18.5 Communities & Notifications Screens (4)

| Screen ID | Screen Name | Module | Entry Point | Main Action | Secondary Actions | Exit Routes | Required Data | States | Permissions | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SCR-COM-01` | Communities Directory | Communities | `SCR-HOME-01`, `SCR-EXP-01`, `SCR-PRO-01` | Browse & search curated Pune communities | Filter by category or `My Communities` | `SCR-COM-02`, Back | Community list, membership badges | Loading, Populated, Empty, Error | None | **MVP** |
| `SCR-COM-02` | Community Detail | Communities | `SCR-COM-01`, `SCR-HOME-01` | `Join` / `Leave` community & view plans | View members, view community rules, `Report` | `SCR-ACT-01`, `SCR-PPL-01`, `SCR-SAF-05` | Community profile, rules, linked activities, members | Loading, Populated, Empty activities, Error | None | **MVP** |
| `SCR-NOT-01` | Notifications Centre | Notifications | Home/Explore Bell icon | Tap notification to open target | Filter (`All / Activities / Requests`), Mark all read | `SCR-ACT-01`, `SCR-ACT-02`, `SCR-NOT-02`, `SCR-MSG-02`, `SCR-PPL-02` | Cursor notifications list | Loading, Populated, Empty, Target Expired Fallback | Push (via Pre-Prompt) | **MVP** |
| `SCR-NOT-02` | Activity Reminder Detail | Notifications | Push (`T-24h`/`T-2h`), `SCR-NOT-01` | Confirm readiness -> Directions / Chat | Leave plan early, view checklist | `SCR-ACT-03`, `SCR-MSG-02`, `SCR-ACT-01` | Activity reminder summary + gate note | Loaded, Cancelled/Expired fallback | None | **MVP** |

### 18.6 Profile, Settings & Safety Screens (13)

| Screen ID | Screen Name | Module | Entry Point | Main Action | Secondary Actions | Exit Routes | Required Data | States | Permissions | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `SCR-PRO-01` | My Profile Hub | Profile | Tab 5 | Navigate personal plans, circles & settings | Complete profile prompt, Edit profile, Safety Centre | `SCR-PRO-02`, `SCR-PRO-03`, `SCR-SAV-01`, `SCR-PPL-02`, `SCR-COM-01`, `SCR-SAF-01`, `SCR-SET-01` | Own profile summary, counts, completion % | Loading, Populated, Offline | None | **MVP** |
| `SCR-PRO-02` | My Activities | Profile | `SCR-PRO-01`, Post-publish | Switch tabs (`Upcoming / Created / Past`) | Open detail, open chat, manage created plan | `SCR-ACT-01`, `SCR-CRT-05`, `SCR-MSG-02`, `SCR-ACT-04` | Filtered user activities | Loading, Populated, Empty per tab, Offline | None | **MVP** |
| `SCR-PRO-03` | Edit Profile & Preferences | Profile | `SCR-PRO-01` | Save updated bio, photo, interests & prefs | Preview public card (`SCR-PPL-01` self preview) | `SCR-PRO-01`, `SCR-PPL-01` | Own profile + taxonomy | Initial, Uploading, Validation Error, Saving | Camera/Gallery | **MVP** |
| `SCR-SET-01` | Settings Home | Profile | `SCR-PRO-01` gear icon | Open sub-settings or Logout | Change password, FAQ/Support, Terms/Privacy | `SCR-SET-02`, `SCR-SET-03`, `SCR-SET-04`, `SCR-SAF-01`, `SCR-AUTH-02` | User email, basic config | Initial, Logout Confirm | None | **MVP** |
| `SCR-SET-02` | Notification Settings | Notifications | `SCR-SET-01`, `SCR-NOT-01` | Toggle category & channel notifications | View OS push status | `SCR-SET-01` | Notification preferences DTO | Loading, Saved, Error | OS Push | **MVP** |
| `SCR-SET-03` | Location & Privacy Settings | Safety/Profile | `SCR-SET-01`, `SCR-SAF-01` | Configure profile visibility & home radius | Open Blocked Users, request OS GPS permission | `SCR-EXP-03`, `SCR-SAF-04`, `SCR-SET-01` | Privacy & location settings DTO | Loading, Saved, Permission Denied | Optional Location | **MVP** |
| `SCR-SET-04` | Delete Account Flow | Profile/Safety | `SCR-SET-01` | Enter reason + password -> Erase account | Keep account (`Cancel`) | `SCR-AUTH-02` (post-delete), `SCR-SET-01` | Active plans warning count | Step 1/Step 2, Invalid Password, Deleting, Success | None | **MVP** |
| `SCR-SAF-01` | Safety Centre | Safety | `SCR-PRO-01`, `SCR-SET-01`, `SCR-ACT-01` | Access guides, helplines & reporting | View moderation status, Blocked users | `SCR-SAF-02..06`, `SCR-SET-03` | Verification badge, active report count | Loaded | None | **MVP** |
| `SCR-SAF-02` | Meet Safely Guide | Safety | `SCR-SAF-01`, pre-join tips | Read 4 safety rules & acknowledge | Open Emergency Helplines | `SCR-SAF-03`, Back | Static vetted safety copy | Loaded | None | **MVP** |
| `SCR-SAF-03` | Emergency Information | Safety | `SCR-SAF-01`, `SCR-ACT-01` menu | Tap to call `112 / 100 / 1091 / 108` | Submit post-incident report (`SCR-SAF-05`) | OS Phone Dialer, `SCR-SAF-05` | Pune & India verified helpline list | Loaded | None | **MVP** |
| `SCR-SAF-04` | Blocked Users | Safety | `SCR-SAF-01`, `SCR-SET-03` | Unblock restricted profile | Cancel | `SCR-SAF-01` | Blocked users list | Loading, Populated, Empty, Error | None | **MVP** |
| `SCR-SAF-05` | Unified Report & Confirmation | Safety | Any `... -> Report` menu | Select reason + add details -> Submit | Toggle `"Also block user"`, attach screenshot | `SCR-SAF-06`, Calling screen | Target entity type & ID | Step 1/Step 2, Submitting, Confirmation | Gallery (optional) | **MVP** |
| `SCR-SAF-06` | Moderation & Report Status | Safety | `SCR-SAF-01`, `SCR-SAF-05` | View submitted report status | Read resolution outcome | `SCR-SAF-01` | User's submitted reports | Loading, Populated, Empty, Error | None | **MVP** |

*(Phase 2 & 3 additions not in MVP count: `SCR-SPN-*` Spontaneous "I'm Free" & Quick Plans, `SCR-PPL-03/04` People Search & Suggested People, `SCR-COM-03/04` Create Community & Community Chat/Posts, `SCR-EXP-04` Waitlist / Check-In, `SCR-HOST-*` Commercial Hosting & Payments, `SCR-MAP-02` Phase 3 Ghost Mode / Friend Sharing.)*

---

## 19. Navigation Transition Tables

### 19.1 Authentication Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-AUTH-01` (Splash) | App Launch | Refresh token valid + onboarded | `SCR-HOME-01` | Network timeout -> Retry overlay; Invalid token -> `SCR-AUTH-02`/`05` |
| `SCR-AUTH-01` (Splash) | App Launch | Token valid + unverified email | `SCR-AUTH-04` | Error -> `SCR-AUTH-05` |
| `SCR-AUTH-01` (Splash) | App Launch | Token valid + incomplete setup | `SCR-ONB-01..03` | Error -> Retry |
| `SCR-AUTH-03` (Sign Up) | Tap `Create account` | Age `< 18` years | `SCR-AUTH-07` (18+ Notice) | Blocks account creation; clears sensitive draft |
| `SCR-AUTH-03` (Sign Up) | Tap `Create account` | Age `>= 18` & valid form | `SCR-AUTH-04` (OTP) | Duplicate email / network error -> Inline message, keep fields |
| `SCR-AUTH-04` (OTP) | Tap `Verify` | Valid 6-digit OTP | `SCR-ONB-01` (or `SCR-HOME-01`) | Invalid OTP -> Show attempts left; 5 fails -> Require `Resend` |
| `SCR-AUTH-05` (Sign In) | Tap `Sign in` | Valid credentials & verified | `SCR-HOME-01` (or `SCR-ONB-01`) | Bad creds -> Inline error; Suspended -> Suspension notice; `429` -> Wait timer |
| `SCR-AUTH-06` (Recovery) | Submit Reset OTP + Password | Valid OTP & password `>= 8` | `SCR-AUTH-05` (Success banner) | Expired/wrong OTP -> Inline error without exposing account existence |

### 19.2 Onboarding Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-ONB-01` (Basics) | Tap `Continue` | Name `>= 2` chars | `SCR-ONB-02` | Photo upload failed -> Allow Retry or Skip photo |
| `SCR-ONB-02` (Interests) | Tap `Continue` | `>= 3` interests selected | `SCR-ONB-03` | `< 3` selected -> Button disabled + helper prompt |
| `SCR-ONB-03` (Location) | Tap `Detect neighborhood` | User accepts pre-prompt & OS GPS | Auto-selects locality on `SCR-ONB-03` | OS Denied -> Toast + keep manual neighborhood selector |
| `SCR-ONB-03` (Location) | Tap `Continue` | Neighborhood selected | `SCR-ONB-04` | Validation error if none picked |
| `SCR-ONB-04` (Preview) | Tap `Finish & Explore` | Save succeeds | `SCR-HOME-01` | Save fails -> Retry modal keeping onboarding progress |

### 19.3 Home Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-HOME-01` | Tap Activity Card | Activity accessible | `SCR-ACT-01` | Offline uncached -> Offline detail warning |
| `SCR-HOME-01` | Tap Neighborhood Pill | Any | `SCR-EXP-03` (Modal) | Reloads Home on new neighborhood; fallback to previous on fail |
| `SCR-HOME-01` | Tap Category Chip | Any | `SCR-EXP-01` (pre-filtered) | N/A |
| `SCR-HOME-01` | Tap Bookmark Icon | Online | Optimistic Save toggle | API fail -> Revert icon + `"Couldn't save — Retry"` toast |
| `SCR-HOME-01` | Tap Bell / Search | Any | `SCR-NOT-01` / `SCR-EXP-01` | N/A |

### 19.4 Explore Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-EXP-01` | Enter search / Apply Filters | Matching results `> 0` | Updated `SCR-EXP-01` | Network fail -> Preserve filters + inline `Retry` |
| `SCR-EXP-01` | Apply Filters | Matching results `== 0` | Empty state on `SCR-EXP-01` | Shows `Clear filters` & `Create this plan` (`SCR-CRT-01`) |
| `SCR-EXP-01` | Tap `Map` Toggle | Any | `SCR-EXP-02` (same filters) | Map tile error -> Fallback CTA to `List View` |
| `SCR-EXP-01` | Tap Activity Card | Any | `SCR-ACT-01` | Back returns to preserved scroll & filters |

### 19.5 Activity Creation Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `Tab 3 (+)` | Tap Center Action | Verified & onboarded | `SCR-CRT-01` | Offline -> `"Connect to internet to create a plan"` toast |
| `SCR-CRT-01` | Tap `Next: Schedule` | Title, Category, Desc, Rule valid | `SCR-CRT-02` | Inline field highlights; keep draft |
| `SCR-CRT-02` | Tap `Next: Participation` | Future time `>= 30m` & Public venue pinned | `SCR-CRT-03` | Residential keywords -> Warning/block until fixed |
| `SCR-CRT-03` | Tap `Preview Activity` | Cap `2–30` & Cost type set | `SCR-CRT-04` | Inline range error |
| `SCR-CRT-04` | Tap `Publish Plan` | Within host rate limits | `SCR-ACT-01` (Published) | Rate limit / network fail -> Stay on `SCR-CRT-04` with Retry & draft preserved |

### 19.6 Activity Joining Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-ACT-01` | Tap `Join plan` | `Open` + spots left + first 3 joins | `SafetyChecklistSheet` -> Confirm -> `SCR-ACT-01` (Joined) | `409 FULL` -> `"Last spot taken"` sheet -> `SCR-EXP-01` |
| `SCR-ACT-01` | Tap `Request to join` | `Approval required` + spots left | Request Modal -> `SCR-ACT-01` (`Pending`) | Full before submit -> Error modal |
| `SCR-ACT-01` | Tap `Leave plan` | Confirmed participant | Confirm Modal -> `SCR-ACT-01` (`Open`) | Network error -> Keep spot, show Retry |
| `SCR-ACT-02` | Host taps `Approve` | Spots still available | Attendee added to `Confirmed` & `SCR-MSG-02` | Spot filled concurrently -> Auto-close alert |
| `SCR-ACT-02` | Host taps `Decline` | Pending request | Request removed silently | Network fail -> Retry |

### 19.7 Map Discovery Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-EXP-02` | Tap Cluster Bubble | `zoom < max` | Smooth camera zoom-in | Overlap at max zoom -> Cluster list bottom sheet |
| `SCR-EXP-02` | Tap Activity Pin | Any | `MapPreviewCard` bottom sheet | Pin removed/expired -> Toast `"Plan ended"` & refresh |
| `MapPreviewCard` | Tap `View plan` | Accessible | `SCR-ACT-01` | Blocked/deleted -> `"Plan unavailable"` |
| `SCR-EXP-02` | Tap `Near me` | OS permission not granted | `LocationPrePrompt` -> OS Dialog | Denied -> Center on manual Pune neighborhood |
| `SCR-EXP-02` | Pan `> 1.5 km` & tap `Search this area` | Online | Refresh pins in bounding box | API fail -> Keep existing pins + Retry pill |

### 19.8 Connections Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-ACT-02` / `04` / `SCR-COM-02` | Tap Member Card | Not blocked | `SCR-PPL-01` | Blocked -> `"User Unavailable"` |
| `SCR-PPL-01` | Tap `Connect` | Shared activity/community & not blocked | `SCR-PPL-01` (`Pending`) | Cooldown/limit hit -> Polite toast |
| `SCR-PPL-02` | Tap `Accept` | Valid pending request | Mutual `Connection` -> option `Say hi` (`SCR-MSG-02`) | Request withdrawn -> `"Request no longer available"` |
| `SCR-PPL-01` / `02` | Tap `Remove Connection` | Confirm Dialog accepted | Removes connection & locks 1:1 DM | Network fail -> Revert + Retry |

### 19.9 Messaging Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-MSG-01` | Tap Thread | Active membership | `SCR-MSG-02` | Blocked/removed -> Read-only or Unavailable state |
| `SCR-ACT-01` | Tap `Open Activity Chat` | Confirmed or Host | `SCR-MSG-02` (Activity Group) | Left/removed concurrently -> Refresh `SCR-ACT-01` |
| `SCR-MSG-02` | Tap `Send` | Valid text (`1–1000` chars) & online | Appends bubble -> `Sent` | Offline/timeout -> Bubble stays with `! Failed — Tap to retry` |
| `SCR-MSG-02` | Tap Pinned Venue Banner | Activity active | `SCR-ACT-01` | Cancelled/archived -> Shows notice |

### 19.10 Communities Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-HOME-01` / `SCR-EXP-01` / `SCR-PRO-01` | Tap Communities entry | Any | `SCR-COM-01` | Offline -> Cached communities list |
| `SCR-COM-01` | Tap Community Card | Active community | `SCR-COM-02` | Unavailable -> Toast + refresh |
| `SCR-COM-02` | Tap `Join Community` | Open seed community | `SCR-COM-02` (`Joined` + activity alerts option) | Network error -> Retry |
| `SCR-COM-02` | Tap Linked Activity | Active | `SCR-ACT-01` | N/A |

### 19.11 Notifications Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-NOT-01` / Push | Tap Join Request notif | User is Host & activity live | `SCR-ACT-02` (Requests) | Activity cancelled/deleted -> Fallback `"Plan ended"` + `Explore` |
| `SCR-NOT-01` / Push | Tap Reminder notif | Activity still upcoming | `SCR-NOT-02` | Cancelled -> `SCR-ACT-01` (`Cancelled` state) |
| `SCR-NOT-01` / Push | Tap Chat notif | User still in room | `SCR-MSG-02` | Removed/blocked -> `SCR-MSG-01` + Toast |
| `SCR-NOT-01` / Push | Tap Deep Link (Unauth) | User logged out | `SCR-AUTH-05` -> resumes target post-login | Cancelled/invalid -> `SCR-HOME-01` |

### 19.12 Profile and Settings Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-PRO-01` | Tap `Edit Profile` | Any | `SCR-PRO-03` | Upload/save error -> Keep edits + Retry |
| `SCR-PRO-01` | Tap `My Activities` | Any | `SCR-PRO-02` | Offline -> Cached tabs |
| `SCR-SET-01` | Tap `Logout` -> Confirm | Any | `SCR-AUTH-02` (clears local state) | Network fail on token revoke -> Still wipes local tokens safely |
| `SCR-SET-04` | Confirm Password & Delete | Password matches | `SCR-AUTH-02` (Deletion scheduled) | Wrong password -> Inline error keeping modal open |

### 19.13 Safety Transitions

| Source Screen | Action | Condition | Destination | Failure Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `SCR-ACT-01` / `SCR-PPL-01` / `SCR-MSG-02` | Tap `Report` | Any | `SCR-SAF-05` | Offline -> Queue warning / Retry on submit |
| `SCR-SAF-05` | Tap `Submit Report` | Reason chosen | `SCR-SAF-05` (Confirmation) -> `SCR-SAF-06` | Network fail -> Preserve description + Retry |
| `SCR-PPL-01` / `SCR-MSG-02` | Tap `Block` -> Confirm | Any | Calling feed/list (target isolated) | API fail -> Retry without misleading blocked badge |
| `SCR-SAF-04` | Tap `Unblock` -> Confirm | Blocked user exists | Updated `SCR-SAF-04` | Network fail -> Retry |

---

## 20. Mermaid Diagrams

### 20.1 Overall Application Navigation

```mermaid
flowchart TD
    Launch["App Launch (SCR-AUTH-01)"] --> AuthGate{"Authenticated & Verified?"}
    AuthGate -- "No" --> AuthFlow["Auth Stack (Welcome / Sign Up / Sign In / OTP)"]
    AuthFlow --> OnbCheck{"Onboarding Complete?"}
    AuthGate -- "Yes" --> OnbCheck
    OnbCheck -- "No" --> OnbFlow["4-Step Onboarding (SCR-ONB-01..04)"]
    OnbFlow --> Tabs
    OnbCheck -- "Yes" --> Tabs["5-Tab Main Shell"]

    Tabs --> TabHome["Tab 1: Home (SCR-HOME-01)"]
    Tabs --> TabExplore["Tab 2: Explore (SCR-EXP-01 / Map SCR-EXP-02)"]
    Tabs --> TabCreate["Tab 3: Create (+) -> Modal Wizard (SCR-CRT-01..04)"]
    Tabs --> TabInbox["Tab 4: Inbox (SCR-MSG-01)"]
    Tabs --> TabProfile["Tab 5: Profile (SCR-PRO-01)"]

    TabHome --> ActDetail["Activity Detail (SCR-ACT-01)"]
    TabExplore --> ActDetail
    TabHome --> Communities["Communities (SCR-COM-01 / 02)"]
    TabHome --> Notifs["Notifications (SCR-NOT-01)"]
    TabInbox --> ChatRoom["Chat Room (SCR-MSG-02)"]
    ActDetail --> ChatRoom
    TabProfile --> Settings["Settings & Safety (SCR-SET-01 / SCR-SAF-01)"]
```

### 20.2 Authentication and Onboarding

```mermaid
flowchart TD
    Splash["SCR-AUTH-01: Splash"] --> HasToken{"Valid Refresh Token?"}
    HasToken -- "No" --> Welcome["SCR-AUTH-02: Welcome Slides"]
    Welcome --> Choice{"User Choice"}
    Choice -- "Get started" --> SignUp["SCR-AUTH-03: Sign Up"]
    Choice -- "Sign in" --> SignIn["SCR-AUTH-05: Sign In"]
    SignIn -- "Forgot password" --> Recovery["SCR-AUTH-06: Forgot & Reset Password"]
    Recovery --> SignIn

    SignUp --> AgeCheck{"Age >= 18?"}
    AgeCheck -- "No" --> AgeBlock["SCR-AUTH-07: Under-18 Blocked (DPDP Act)"]
    AgeCheck -- "Yes" --> OTP["SCR-AUTH-04: Email OTP Verification"]
    SignIn -- "Email unverified" --> OTP
    OTP -- "Verified" --> Step1["SCR-ONB-01: Name, Photo, Bio"]

    HasToken -- "Yes & Verified" --> OnbDone{"Profile Setup Complete?"}
    OnbDone -- "No" --> Step1
    OnbDone -- "Yes" --> Home["SCR-HOME-01: Home Feed"]

    Step1 --> Step2["SCR-ONB-02: Interests (Min 3)"]
    Step2 --> Step3["SCR-ONB-03: Pune Neighborhood & Optional GPS"]
    Step3 --> Step4["SCR-ONB-04: Preview & Optional Prefs"]
    Step4 --> Home
```

### 20.3 Activity Discovery

```mermaid
flowchart LR
    Home["SCR-HOME-01: Home"] -->|"Category Chip / See All"| ExploreList["SCR-EXP-01: Explore List"]
    Home -->|"Tap Card"| ActDetail["SCR-ACT-01: Activity Detail"]
    ExploreList -->|"Search / Filter / Sort"| Query{"Results > 0?"}
    Query -- "Yes" --> ExploreList
    Query -- "No" --> Empty["Empty State (Clear Filters OR Create Plan)"]
    Empty -->|"Create Plan"| Create["SCR-CRT-01: Create Step 1"]
    ExploreList <-->|"List / Map Toggle"| ExploreMap["SCR-EXP-02: EXTROLY Map"]
    ExploreMap -->|"Tap Pin"| Preview["Map Preview Card"]
    Preview -->|"View Plan"| ActDetail
    ExploreList -->|"Tap Result"| ActDetail
```

### 20.4 Activity Creation

```mermaid
flowchart TD
    Trigger["Tap Tab 3 (+) or Create CTA"] --> Step1["SCR-CRT-01: Details, Category, Cover, Join Rule"]
    Step1 -->|"Valid"| Step2["SCR-CRT-02: Date, Time & Public Venue Pin"]
    Step2 --> VenueCheck{"Public Venue Valid & Time >= 30m?"}
    VenueCheck -- "Residential Keywords / Past Time" --> Step2
    VenueCheck -- "Valid" --> Step3["SCR-CRT-03: Capacity (2-30), Skill, Cost Info"]
    Step3 --> Preview["SCR-CRT-04: Preview (1/N Spots)"]
    Preview -->|"Edit"| Step1
    Preview -->|"Publish Plan"| PublishResult{"Publish API Succeeded?"}
    PublishResult -- "Yes (Activity + Chat Created)" --> Live["SCR-ACT-01: Published Activity"]
    PublishResult -- "Rate Limit / Error" --> Preview
```

### 20.5 Activity Joining and Approval

```mermaid
flowchart TD
    Detail["SCR-ACT-01: Activity Detail"] --> CheckState{"Spots Available?"}
    CheckState -- "No (Full)" --> Full["Activity Full (Save / Browse Similar)"]
    CheckState -- "Yes" --> Rule{"Join Rule?"}

    Rule -- "Open to All" --> SafetyCheck{"First 3 Joins?"}
    SafetyCheck -- "Yes" --> Tips["Safety Checklist Sheet"]
    SafetyCheck -- "No" --> AtomicJoin["POST /join (Atomic Spot Lock)"]
    Tips --> AtomicJoin

    AtomicJoin -- "Success" --> Confirmed["Joined State + Meetup Pin + Activity Chat"]
    AtomicJoin -- "409 Race Full" --> Full

    Rule -- "Approval Required" --> ReqModal["Request Note Modal"]
    ReqModal --> Pending["Pending Request State"]
    Pending --> HostDecision{"Host Action in SCR-ACT-02"}
    HostDecision -- "Approve (Spot Free)" --> Confirmed
    HostDecision -- "Decline / Auto-Expire" --> Declined["Request Closed + Explore Other Plans"]
    Confirmed -->|"Participant Leaves"| Left["Spot Freed + Chat Removed"]
```

### 20.6 Map Discovery

```mermaid
flowchart TD
    OpenMap["Open Map (SCR-EXP-02)"] --> LocCheck{"Foreground GPS Granted?"}
    LocCheck -- "Yes" --> CenterGPS["Center on User Pune Area"]
    LocCheck -- "No (Default)" --> CenterHood["Center on Selected Pune Neighborhood"]

    CenterGPS --> FetchPins["Fetch Viewport Public Venues (PostGIS Bounds)"]
    CenterHood --> FetchPins

    FetchPins --> TileStatus{"Map Tiles & API OK?"}
    TileStatus -- "Error" --> Fallback["Fallback Banner -> Switch to List View"]
    TileStatus -- "OK" --> Render["Render Public Pins & Clusters (Zero User Dots)"]

    Render -->|"Tap Cluster"| ZoomCluster["Zoom In / Cluster List Sheet"]
    Render -->|"Tap Pin"| PreviewCard["Preview Sheet (Venue Area, Spots, Rounded Dist)"]
    Render -->|"Pan > 1.5km"| SearchArea["Tap Search This Area"]
    SearchArea --> FetchPins
    PreviewCard -->|"View Plan"| Detail["SCR-ACT-01 (Exact Gate Unlocked Only If Joined)"]
```

### 20.7 People Connections

```mermaid
flowchart LR
    Context["Shared Context (SCR-ACT-02 / SCR-ACT-04 / SCR-COM-02)"] --> ViewProf["SCR-PPL-01: Public Profile"]
    ViewProf -->|"Tap Connect"| Pending["Request Sent (Pending)"]
    Pending -->|"Recipient Reviews in SCR-PPL-02"| Decision{"Accept or Decline?"}
    Decision -- "Accept" --> Connected["Mutual Connection Established"]
    Decision -- "Decline" --> SilentEnd["Request Removed (No Negative Alert)"]
    Connected --> DirectDM["Unlock 1:1 Direct Chat (SCR-MSG-02)"]
    Connected -->|"Remove Connection"| Unconnected["Connection Severed"]
    ViewProf -->|"Block User"| Isolated["Bidirectional Block (SCR-SAF-04)"]
```

### 20.8 Messaging

```mermaid
flowchart TD
    Entry["Inbox (SCR-MSG-01) / Activity Chat CTA / Connection Message CTA"] --> AuthCheck{"Active Member & Not Blocked?"}
    AuthCheck -- "No" --> Restricted["Locked / Unavailable State"]
    AuthCheck -- "Yes" --> Room["SCR-MSG-02: Chat Room"]
    Room --> JoinSocket["Socket.IO Auth + conversation:join + Catch-up Sync"]
    JoinSocket --> Compose["Send Text Message (clientMessageId)"]
    Compose --> Persist{"Persist to PostgreSQL"}
    Persist -- "Success" --> Broadcast["Ack -> Broadcast message:new -> Push Offline Users"]
    Persist -- "Offline / Timeout" --> FailedBubble["Local Bubble: Failed - Tap to Retry"]
    FailedBubble -->|"Tap Retry / Reconnect"| Persist
```

### 20.9 Community Management

```mermaid
flowchart TD
    Browse["SCR-COM-01: Communities Directory"] --> Detail["SCR-COM-02: Community Detail & Rules"]
    Detail -->|"MVP Member: Join"| Member["Joined Seed Community -> View Linked Plans & Alerts"]
    Member -->|"Tap Linked Plan"| Plan["SCR-ACT-01: Activity Detail"]
    Member -->|"Leave Community"| ConfirmLeave["Confirm Leave -> Unsubscribed"]
    Detail -->|"Report Community"| Report["SCR-SAF-05: Report Flow"]

    Member -->|"MVP Seed Admin"| LinkPlan["Link Official Activity in Create / Edit"]
    Browse -.->|"Phase 2 Self-Serve"| CreateCom["Create Community Wizard (Rules & Roles)"]
    CreateCom -.->|"Phase 2"| ManageCom["Posts, Group Chat & Co-Moderator Management"]
```

### 20.10 Reporting and Blocking

```mermaid
flowchart TD
    Trigger["Overflow Menu on Profile / Activity / Chat / Community"] --> Choice{"Block or Report?"}

    Choice -- "Block User" --> ConfirmBlock["Confirm Block Dialog"]
    ConfirmBlock --> ExecBlock["POST /safety/blocks (Instant Bidirectional Isolation)"]
    ExecBlock --> HideAll["Hide Profiles, Plans, Connections & Lock 1:1 Chat"]

    Choice -- "Report Content / User" --> Reason["SCR-SAF-05 Step 1: Select Reason"]
    Reason --> Details["SCR-SAF-05 Step 2: Details + Optional Also Block"]
    Details --> Submit["Persist Snapshot + Auto-Hide for Reporter"]
    Submit --> Threshold{"Unique Reports >= 3?"}
    Threshold -- "Yes" --> AutoPause["Auto-Pause Public Visibility -> P0/P1 Queue"]
    Threshold -- "No" --> Queue["Moderation Triage Queue -> Status in SCR-SAF-06"]
```

---

## 21. UI States and Edge Cases

Every major MVP screen defines deterministic behavior across all 8 runtime states:

| Screen Group | Initial / Loading | Success | Empty | Error | Offline | Permission Denied | Restricted Access |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Auth & Onboarding** | Inline button spinner; splash check `<2s` | Progresses cleanly to next step / Home | N/A | Preserves form text; clear field errors & Retry | Disables submit with `"Internet required to sign up/verify"` | Step 3 GPS denied -> keeps manual neighborhood picker | Age `<18` -> `SCR-AUTH-07`; Suspended -> Logout status screen |
| **Home & Explore** | Skeleton cards matching layout | Populated cards / pins | Context message + `Reset filters` / `Create plan` | Non-destructive error card + `Retry` | Top banner `"Offline — cached plans"`; read-only cache works | Map GPS denied -> centers on chosen neighborhood | Blocked hosts/users automatically excluded from server query |
| **Activity Detail** | Detail shimmer skeleton | Full details + role-based CTA | N/A | Retry full detail fetch | Cached read-only details; Join/Leave disabled offline | N/A | Cancelled/Expired banner; Blocked -> generic `"Plan unavailable"` |
| **Create / Edit Activity** | Instant draft load; `Saving...` button spinner | Confirmation sheet + redirect to `SCR-ACT-01` | N/A | Keeps entire draft intact; highlights invalid field or rate-limit | Blocks Publish with `"Draft saved locally — retry online"` | Gallery denied -> default category cover art works cleanly | Non-host attempting edit URL -> `403` back to `SCR-ACT-01` |
| **Chat Room** | Message skeleton + pinned bar | Chronological messages + `Sent/Delivered` | `"Say hello! Coordinate meetup details here"` | Failed message stays visible with `Tap to retry` | Read cached history; outgoing marked `Failed / Retry` | N/A | Left/kicked/cancelled -> Read-only or redirect; Blocked -> Locked |
| **Communities** | Card skeletons | Community details + linked activities | `"No upcoming plans in this community yet"` | Inline `Retry` | Cached joined communities readable | N/A | Non-admin cannot link official plans |
| **Notifications & Profile** | List skeletons | Populated lists & counts | Helpful empty state + `Explore Pune plans` | Inline `Retry` | Cached My Activities/Profile readable; Delete/Edit disabled | Push denied -> silent fallback to In-app Notification Centre | Unauthenticated deep link -> Sign In -> resumes target |

**Back-Navigation & Recovery Guarantee:** Pressing Back from an error or offline state never traps the user; partial user inputs in Forms (`Sign Up`, `Create Activity`, `Report`) are preserved in component/Zustand state across retries.

---

## 22. Stitch Reference Mapping

> **Audit Basis:** Direct inspection of the untouched ZIP archive (`stitch_application_ui_redesign (1).zip`, `316` files: `1` design system + `315` HTML screens) and its extracted reference directory under `docs/design/stitch_application_ui_redesign/`.

### 22.1 Actual File Inventory & Module Grouping
All **315 HTML screens** and `extroly_design_system.md` are cataloged in full in [docs/design/README.md](../design/README.md) across **16 functional groups**:
- **MVP-Aligned Consumer Prototypes (~105 screens):** Auth, Onboarding, Profile Setup, Home, Explore, Map, Create/Detail/Join/Lifecycle, Connections, Chats, Lean Communities, Notifications, Profile/Saved/Settings, Safety/Reporting, Media/System utilities.
- **Phase 2 Growth Prototypes (~45 screens):** Spontaneous `"I'm Free"` (`10`), People Search/Suggestions (`3`), Self-Serve Community Creation/Posts/Chat/Invites (`10`), Check-in/Waitlists/Invites (`13`), Public Ratings/Reviews (`7`), Collections (`3`).
- **Phase 3 Commercial & Hosting Prototypes (~36 screens):** Paid Experiences, Bookings, Payments, Refunds, Host Dashboard, Earnings, Payouts.
- **Internal Admin & Ops Prototypes (`24` screens):** `Extroly Admin — ...` dashboards, moderation, analytics, and verification queues.

### 22.2 Duplicate & Overlapping Stitch Screens Identified

| Overlapping Stitch HTML Files | Redundancy / Issue Found on Inspection | Consolidated Canonical MVP Screen |
| :--- | :--- | :--- |
| `account_verification` & `user_verification` | Both show identical Phone + Aadhaar/PAN/License + Selfie verification flow. | **Excluded from MVP** (Deferred to Phase 3 paid hosts only). |
| `create_activity` vs `create_step_1_details..3` & `preview_activity` | `create_activity` is an extra template picker duplicating `Step 1`; `preview_activity` shows `0/6` spots instead of `1/6`. | `SCR-CRT-01`..`SCR-CRT-04` (3 steps + Preview with `1/N` host count). |
| `chat_room`, `activity_chat`, `activity_chat_preview`, `group_chat`, `individual_chat` | 5 separate HTML files representing two core UI patterns (Activity Group Chat vs 1:1 Direct Chat). | `SCR-MSG-02` (single adaptive Chat Room component). |
| `activity_reminder_details` & `reminder_detail` | Two nearly identical `"Starts in 2 hours"` reminder screens (both embedding Phase 2 check-in QR CTA). | `SCR-NOT-02` (Activity Reminder Detail). |
| `notification_preferences` & `notification_settings` | Unnecessary split between notification types and delivery channels. | `SCR-SET-02` (Unified Notification Settings). |
| `nearby_activities`, `recommended_for_you`, `today_s_activities`, `tonight_s_activities`, `this_weekend`, `trending_activities`, `free_activities`, `activity_search_results` | 8 pre-filtered Explore list variations duplicating `explore` with different query presets. | `SCR-EXP-01` (Explore List with filter presets). |
| `my_activities`, `activities_i_created`, `activities_i_joined`, `past_activities` | 4 separate HTML screens representing tabs inside one screen. | `SCR-PRO-02` (Tabbed My Activities). |
| `no_data` + 5 module `*_empty_state` screens | Generic empty layouts that should use one reusable component. | Shared `<EmptyState />` component across screens. |
| `profile_preview` & `setup_profile_preview` | Two public-preview views for own profile. | `SCR-ONB-04` (Onboarding) & `SCR-PPL-01` (Self Preview). |
| `email_verification` & `otp_verification` | One uses magic email link; the other mixes SMS phone + email OTP. | `SCR-AUTH-04` (Single Email 6-digit OTP per TRD). |
| `request_submitted` & `join_request_pending` | Separate pending screens for activity vs community. | Inline `Pending` state on `SCR-ACT-01` (and Phase 2 Community). |
| `accept_request` / `reject_request` vs `join_approval_notification` | Connection vs Activity join status screens. | Handled in `SCR-PPL-02` / `SCR-NOT-01` / `SCR-ACT-01`. |

### 22.3 Outdated / PRD-Divergent Stitch Screens
- **Bottom Nav Tab 4 Split — Resolved:** Some Stitch exports label Tab 4 `Groups`; the canonical product choice and app implementation are **`Inbox`**. Communities remain available from Explore and Home.
- **Auth & Setup Divergence:** `sign_up` displays Google login & phone field (Phase 2); `setup_*` uses `"Step X of 9"` instead of 4 lean steps.
- **Privacy & Compliance Conflict:** `user_verification` / `account_verification` request Aadhaar/PAN scans (rejected for MVP under DPDP data minimization).
- **Phase Leakages Inside MVP Screens:** `activity_full`, `cancel_participation`, and `activity_rules` reference Phase 2 Waitlists; `activity_reminder_details`, `safety_tips_before_joining`, and `past_activities` reference Phase 2 Check-in codes (`#EXT-4821`) and public star ratings.

### 22.4 Missing Screen Designs in Stitch (Required for UI/UX Design Brief)
1. **Peer Host Pending Join Requests Queue (`SCR-ACT-02` Host View):** `host_participant_management` is built for paid bookings (`#EXP-9042 · Paid ₹1,457`), and `join_request_notification` only handles 1 request at a time. Missing: unified host screen/tab to review/approve/reject multiple pending requests and remove a peer participant with confirmation.
2. **Host Edit Activity & Cancel Activity Flows (`SCR-CRT-05`):** Stitch has `change_meeting_point` and participant-facing `activity_updated`/`activity_cancelled`, but lacks full Host Edit (with participant-alert confirmation modal) and Host Cancel (with mandatory reason sheet).
3. **Host Mark Complete & Silent Attendance View (`SCR-ACT-04` Host Variant):** Stitch has participant `activity_completed` + `activity_feedback`, but lacks the lightweight host completion / optional attendance confirmation view.
4. **Community Detail Landing Screen (`SCR-COM-02`):** `community_preview` is actually Step 4 of Create Community (`Publish community`), and `join_community` is a modal sheet—there is no browseable Community Overview + Join CTA + Linked Activities landing screen.
5. **Under-18 DPDP Age Gate Rejection Screen (`SCR-AUTH-07`):** Missing in Stitch.
6. **Blocked-User-in-Shared-Group-Chat Warning Banner & Unauthenticated Deep-Link Resume State:** Missing in Stitch.

### 22.5 Stitch-to-MVP Screen Mapping Summary

| Canonical MVP Screen ID | Primary Stitch Reference(s) | Adaptation Needed for MVP |
| :--- | :--- | :--- |
| `SCR-AUTH-01`..`06` | `splash`, `welcome`, `onboarding_*`, `sign_up`, `sign_in`, `otp_verification`, `forgot_password`, `reset_password`, `password_reset_success`, `terms_privacy_consent` | Remove Google/Phone auth from MVP; replace magic link with Email OTP; add DOB `18+` check (`SCR-AUTH-07` new). |
| `SCR-ONB-01`..`04` | `setup_about_you`, `setup_add_profile_photo`, `setup_choose_your_interests`, `setup_location_setup`, `setup_location_permission`, `setup_profile_preview`, `setup_profile_completion_success` | Renumber `"Step 1..4 of 4"`; move social/availability prefs to optional drawer/progressive profile. |
| `SCR-HOME-01`, `SCR-EXP-01..03`, `SCR-SAV-01` | `home`, `explore`, `explore_map`, `map_activity_preview`, `map_filter`, `filter_bottom_sheet`, `sort_results`, `choose_city`, `saved_activities` | Keep canonical Tab 4 = `Inbox`; remove Waitlist/Check-in labels. |
| `SCR-ACT-01..04` | `activity_detail`, `participant_list`, `directions`, `meeting_point`, `location_details`, `activity_rules`, `activity_join_confirmation`, `join_success`, `request_to_join`, `activity_full`, `activity_cancelled`, `activity_completed`, `activity_feedback` | Strip Waitlist/QR check-in/public star rating CTAs; design missing Host Request Queue & Mark Complete view. |
| `SCR-CRT-01..05` | `create_step_1_details`, `create_step_2_schedule`, `create_step_3_participation`, `preview_activity`, `change_meeting_point` | Fix `0/6` -> `1/6` host count on Preview; add missing Host Edit & Cancel flows (`SCR-CRT-05`). |
| `SCR-PPL-01..02`, `SCR-MSG-01..03` | `person_profile`, `connection_profile`, `connections_list`, `connection_requests`, `messages`, `activity_chat`, `individual_chat`, `new_chat_select_person`, `mute_conversation`, `message_failed` | Remove photo/media attach button in MVP chat; standardize 1:1 Connections-only lock & blocked-chat banner. |
| `SCR-COM-01..02`, `SCR-NOT-01..02` | `communities`, `community_activities`, `community_members`, `community_rules`, `join_community`, `leave_community`, `notifications`, `activity_reminder_details`, `push_permission_explanation` | Design missing `SCR-COM-02` landing view; hide Phase 2 Posts/Chat tabs; strip QR check-in from reminder. |
| `SCR-PRO-01..03`, `SCR-SET-01..04`, `SCR-SAF-01..06` | `profile`, `my_activities`, `edit_profile`, `settings_home`, `notification_preferences`, `notification_settings`, `location_privacy`, `privacy_settings`, `delete_account`, `delete_confirmation`, `safety_centre`, `meet_safely_guide`, `safety_tips_before_joining`, `emergency_information`, `blocked_users`, `block_user`, `report_*`, `moderation_status` | Keep canonical Tab 4 = `Inbox`; remove Aadhaar/PAN verification links; merge notification settings cleanly. |

---

## 23. Open Questions

All flow questions below correspond directly to unresolved items in [PRD Section 27](PRD.md#27-open-questions-requiring-founder-decisions) and [TRD Section 20](../technical/TRD.md#20-risks-and-open-questions):

1. **MVP Communities Depth (`PRD #3`):** If founders decide to include self-serve Community Creation in MVP instead of curated seed communities, `SCR-COM-03` (`Create Community Wizard`) must be promoted into the MVP Screen Inventory.
2. **Pre-Connection Host-to-Joiner 1:1 DMs (`PRD #5`):** Currently `SCR-MSG-02` 1:1 DMs require an accepted Connection. If founders allow Host-to-Joiner DMs prior to connection, `SCR-ACT-01`/`SCR-ACT-02` needs a scoped `Message Host/Requester` entry rule.
3. **Private / Invite-Only Activities (`PRD #6`):** If supported at MVP launch, `SCR-CRT-01` / `SCR-CRT-03` needs an `Open/Public vs Invite-Link Only` toggle (already sketched in Stitch `activity_visibility`).
4. **Women-Only Activity Tag (`PRD #7`):** If approved for India safety, `SCR-CRT-03` and `SCR-EXP-01` Filter Sheet require an optional `"Women-Only Circle"` tag + host eligibility check.
5. **Account Recovery Window vs Immediate Deletion (`SCR-SET-04`):** Confirm whether users who confirm deletion see a 14-day grace-period note on re-login or immediate permanent lock with anonymized cleanup.
6. **ORM / Monorepo Structure (`TRD ADR-004 / ADR-009`):** Affects shared Zod validation reuse across `SCR-AUTH-03`, `SCR-CRT-*`, and NestJS DTOs in the next schema/implementation stage.
