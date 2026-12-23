# EXTROLY — Complete Stitch UI/UX Parity Audit & Upgrade Specification

> **Source Analyzed:** [`docs/design/stitch_application_ui_redesign/`](../design/stitch_application_ui_redesign/extroly_design_system.md) (`315` HTML folders + `extroly_design_system.md`) compared against [`apps/mobile/`](../../apps/mobile/package.json) (`52` Expo Router files / `47` canonical screens), [`packages/contracts/`](../../packages/contracts/src/index.ts), and [`apps/api/`](../../apps/api/src/modules/domain-modules.ts) (`15` NestJS modules, `9` SQL migrations).

---

## 1. Executive Audit Summary

All `315` `code.html` files in `docs/design/stitch_application_ui_redesign/` were inspected programmatically and directly read across representative core, secondary, and internal operations flows:

| Metric | Observed in Stitch Reference | Observed in Current Codebase |
| :--- | :--- | :--- |
| **HTML Screens** | `315` directories (`code.html`), zero stray `.png`/`.svg` files on disk | `52` files in `apps/mobile/app/` (`47` screens + `5` `_layout.tsx`) |
| **PRD Phase Breakdown** | `200` MVP Consumer, `64` Phase 2, `38` Phase 3, `11` MVP Ops, `2` Future (`315` total) | Core MVP Consumer (`47` screens) implemented |
| **Design Token System** | Single shared Tailwind config (`light-*` + `dark-*` tokens, `Sora`, `Instrument Sans`, `Space Mono`, `4dp` spacing, `8..28dp/full` radii) | `tokens.ts` already defines `lightColors` and `darkColors`, but `ThemeProvider` (`index.tsx`) hardcodes `mode: 'light'` |
| **External Images (`<img>`)** | `261` `<img>` tags resolve to **`12` unique `lh3.googleusercontent.com/aida/...` URLs** (2 portraits, 6 activity scenes, 2 Pune/community hero banners, 1 illustrated Pune map, 1 profile/explore banner) | Zero external URLs; replaced by `18` minimalist geometric SVGs (3–6 shapes each) in `assets/illustrations/` (`illustrations.ts`) — large visual quality gap vs Stitch |
| **Inline Brand/QR `<svg>`** | `9` files: `7` standard `32×32` marks, `1` `splash` variant, `1` `21×21` brand-blue `qr_invite` matrix | `ExtrolyBrandMark.tsx` matches both brand mark variants accurately; `qr_invite` SVG not implemented |
| **Material Symbols Icons** | `206` unique non-empty icon glyph names used across `315` HTML files | `AppIcon.tsx` currently defines `60` glyphs (`APP_ICON_NAMES`), leaving **`156` Stitch icon names unmapped** |
| **Backend Modules & Migrations** | Full consumer + spontaneous + paid bookings + reviews + admin workflows modeled in UI | `15` NestJS modules, `9` SQL migrations; `AdminController` has only `POST /admin/communities`, `ModerationController` has report list/resolve |

---

## 2. Screen-by-Screen Visual & UX Diff (Existing MVP Screens vs Stitch HTML)

Even inside screens already built for MVP, several concrete layout, visual density, header shell, and component styling differences cause our app to look less faithful to the Stitch HTML prototypes:

### 2.1 Auth, Welcome & Onboarding
1. **Splash (`splash/code.html` vs `src/features/auth/components/StartupSplash.tsx`):**
   - Current baseline is close (`#1D4ED8` canvas, white `80×80` `rounded-2xl` logo tile, `EXTROLY` wordmark, pulsing ring).
   - **Diffs:** Stitch subtitle is `"Good plans start close by"`, bottom status bar copy is `"Finding plans in Pune..."`, and pulse ring uses clean subtle opacity fill rather than just stroke outline.
2. **Welcome (`welcome/code.html` vs `app/(auth)/welcome.tsx`):**
   - **Diffs:** Stitch `welcome/code.html` places top brand row (`28×28` mark + `EXTROLY`) with a right `"Sign in"` outlined pill button (`bg-surface-container-low`), bold `"Welcome to Extroly."` (`display-lg-mobile`), an interactive **`SearchBar`** (`"Search plans in Pune..."`), a **rounded-2xl bordered central illustrated card (`h-64`)**, `"Let’s find your people nearby."`, and `"Explore plans now"` full pill CTA (plus slide variants from `onboarding_explore_more`, `onboarding_find_your_people`, `onboarding_make_plans`, `onboarding_join_the_circle`). Current `welcome.tsx` uses a top light-blue half + overlapping bottom sheet with minimalist 4-shape geometric illustrations.
3. **Sign In & Sign Up (`sign_in/code.html`, `sign_up/code.html` vs `SignIn`, `SignUp`, `AuthScreenShell.tsx`):**
   - **Diffs:** Stitch uses an `h-44` (`176dp`) scrimmed Pune community illustrated header + overlapping `-mt-5 rounded-t-2xl` white sheet; inputs have explicit labels (`rounded-xl`, `#F0F4F8`); Sign In / Sign Up include `"OR"` divider + `"Continue with Google"` pill (`passkey` icon) if OAuth is enabled.
4. **Onboarding Interests (`setup_choose_your_interests/code.html` vs `app/(onboarding)/interests.tsx`):**
   - **Major UX/Visual Diff:** Stitch uses a **2-column `grid-cols-2 gap-3` card grid** where each interest tile has its **category icon (`22dp`) + label** (`rounded-xl p-3.5`), turning `#8EE0FD` (`secondaryContainer`) + `#0037B0` border when selected! Current app uses plain wrap-flex text pills with no category icons.
5. **Onboarding Neighborhood (`setup_location_setup/code.html` vs `app/(onboarding)/neighborhood.tsx`):**
   - **Diffs:** Stitch places an **illustrated Pune neighborhood map card** right above quick neighborhood pills (`Kothrud`, `Baner`, `Koregaon Park`, `Viman Nagar`) and search bar.

### 2.2 Core Tab Shell & Discovery
6. **Bottom Tab Bar (`BottomTabBar.tsx` vs Stitch HTMLs):**
   - **Internal Stitch Conflict:** `6` core HTMLs (`explore_map`, `communities`, `profile`, `create_activity`, `notifications`, `activity_ready`) label Tab 4 **`Groups`** (`groups` icon), whereas `3` HTMLs (`home`, `explore`, `messages`) label Tab 4 **`Messages`** (`chat_bubble_outline` icon).
   - **Badge Color Diff:** Stitch `messages/code.html` uses Cobalt `primaryContainer` (`#1D4ED8`) for unread count badges, whereas `BottomTabBar.tsx` uses `#BA1A1A`.
7. **Home Tab (`home/code.html` vs `app/(tabs)/index.tsx`):**
   - **Top App Bar Diff:** Stitch renders **two compact white floating pills** left (`[20dp mark + "EXTROLY"]` + `[location_on 15dp primary + "Pune" + expand_more 15dp]`) and **two circular icon buttons** right (`notifications` + `chat_bubble_outline` quick messages button!). App currently merges Brand + Pune + Neighborhood into a tall 2-line container and omits the top-right message button.
   - **Hero Bottom Diff (`bottom-9`):** Stitch shows `"Hello Pune,"` + `"Join Various Plans & Communities"` (`headline-lg`) on left + **floating host avatar stack (`-space-x-2` overlapping `36×36` host portraits with white rings)** on right over a vibrant illustrated park/cafe scene (`h-64`). App currently renders a flat greeting over a 4-shape geometric SVG with no host avatars.
   - **Category Row Diff:** Stitch gives distinct semantic icon colors per circle (`Wellness` = `primary`, `Cafes` = `secondary`, `Sports` = `primaryContainer`, `Outdoors` = `secondary`) inside `56×56` bordered circles (`borderWidth: 1, borderColor: outlineVariant`) with `label-md` (`12px`) text.
   - **Activity Card (`ActivityCard.tsx` vs Stitch `card-interactive`):** Stitch cards include a **Cobalt `verified` (`14px`, `FILL=1`) icon** inline before `Host · Cost` (`text-light-primary` `#0037B0`), crisp `64×64` rich thumbnail (`rounded-lg` / `14dp`), `44×44` circular SpotRing (`border-2` alternating `primaryContainer` / `secondary` / `primary`), and **do not squeeze an overlaid bookmark button into top-right card copy**.
8. **Explore List (`explore/code.html` vs `app/(tabs)/explore.tsx`):**
   - **Missing Hero Header:** Stitch `explore/code.html` has an **`h-48` (`192dp`) illustrated Pune discovery header** sharing exact shell parity with Home (two white brand/location pills + notification & message circles + `"Explore Pune"` in white + **floating `List | Map` pill toggle inside the hero**), followed by an **overlapping `-mt-5 rounded-t-2xl` white sheet** holding the full-pill SearchBar, scrollable category pills (`All (4)` etc.), summary row (`"Showing X upcoming plans"` / `"Verified hosts"`), and `ActivityCard` list! App currently starts with a plain white sticky header instead of the illustrated hero.
9. **Filter Sheet (`filter_bottom_sheet/code.html` vs `FilterBottomSheet.tsx`):**
   - **Diffs:** Stitch uses **`grid-cols-4` rectangular (`rounded-xl`) distance buttons** (`2 km`, `5 km`, `10 km`, `All Pune`), secondary-container (`#8EE0FD`) selected state with `1px` `primary` border, and CTA displaying live result count (`"Show 18 matching plans"`).
10. **Explore Map (`explore_map/code.html` vs `ExploreMapView.tsx` & `ExploreMapView.web.tsx`):**
    - **Web Fallback Gap:** `ExploreMapView.web.tsx` currently shows a placeholder (`"Open the map in Extroly mobile"`). Adding an interactive illustrated/vector Pune map canvas on Web matching `explore_map/code.html` (`Free · KP`, `₹150 · Baner`, `₹220 · Deccan`, `Free · Pashan` interactive pins + bottom `MapPreviewCard` + `my_location` recenter button) brings full visual & interactive parity to Expo Web as well as Native Mapbox!

### 2.3 Activity Detail, Wizard, Messages & Communities
11. **Activity Detail (`activity_detail/code.html` vs `app/activities/[id]/index.tsx`):**
    - **Hero & Sheet:** `h-72` illustrated/photo hero + overlapping `-mt-6 rounded-t-2xl` sheet; top row has `[SR][KS][RD][+3]` avatar stack + dark `inverseSurface` `#2C3134` badge (`check_circle FILL=1` + `"6/10 going"` — Stitch uses `#2C3134`, current app uses `secondary` teal badge).
    - **Schedule Card:** Stitch puts circular `36×36` white icon wells (`calendar_today` Cobalt, `location_on` Teal) plus an inline **`"Map"` pill button** on the venue row!
    - **Descriptions + Vertical Action Icons:** Stitch places **stacked circular `36×36` icons beside the Descriptions block** (`chat_bubble_outline` Message host + `favorite`/`bookmark` Save plan) rather than crowding 4 buttons into the hero image header.
    - **Host Card:** Compact bordered row (`surfaceContainerLow`), avatar `44dp`, Cobalt verified badge, host count (`"18 plans hosted"`), and `"Free"` / cost white pill on right.
    - **Sticky Bottom CTA:** Stitch uses **`variant="leadingIconAnchor"`** (`40×40` white circle + `double_arrow` icon + centered `"Join plan · Free"`, shifting to `secondary` `#00677F` when joined). `Button.tsx` already implements `leadingIconAnchor`, so `activities/[id]/index.tsx` just needs to use it!
12. **Create Activity Step 1 (`create_step_1_details/code.html` vs `app/activities/create/step-1.tsx`):**
    - **Diffs:** Stitch uses a **dashed-border (`border-dashed`) cover uploader** with centered `add_photo_alternate` circle icon (`"Upload cover image"`), and **two prominent clickable radio cards** (`Open to all` with `public` icon + filled Cobalt `check_circle`, vs `Approval required` with `person_add`).
13. **Inbox & Chat Room (`messages/code.html`, `chat_room/code.html` vs `inbox.tsx`, `chat/[threadId].tsx`):**
    - **Diffs:** Stitch `messages` header puts circular `notifications` button top-right (`compose` can sit alongside or inline on `Direct`), uses circular `48dp` avatars for both groups (`rounded-full`) and people, and uses `#1D4ED8` Cobalt unread count pills. Stitch `chat_room` shows activity thumbnail + status subtitle (`"6 going · Sat 6:30 AM"`) + `info` button in header, pinned location bar (`"Details"` link), host label badge + verified icon inside incoming bubbles, and rounded pill composer.
14. **Communities (`communities/code.html` vs `communities/index.tsx`):**
    - **Diffs:** Stitch `communities` includes quick `4`-column circular icon category strip (`All`, `Sports`, `Outdoor`, `Learning`) with distinct icon colors, `"4 active"` counter header, `56×56` rounded thumbnails inside compact cards (`Join` primary pill on right).

### 2.4 Profile, Person Profile, Notifications, Safety & Settings
15. **Profile (`profile/code.html` vs `app/(tabs)/profile.tsx`):**
    - **Diffs:** Top-right icon is `settings` (`tune` currently in app); `-mt-12` overlapping `80dp` avatar; stats row uses `#0037B0` Cobalt numbers. Adding `Saved Plans` & `Safety Centre` quick links fits cleanly below Edit Profile / Completion card.
16. **Other Person Profile (`person_profile/code.html` vs `app/people/[userId].tsx`):**
    - **Diffs:** Stitch centers identity inside a clean `surfaceContainerLow` card (`80dp` Cobalt-bordered avatar, `"Member since..."`, vertical hairline dividers between `Activities | Communities | Shared`), a `secondaryContainer` (`#8EE0FD`) `"X Shared Interests"` link card, a `"Mutual Activities"` link card, and full-width `"Send connection request"` CTA.
17. **Safety Centre (`safety_centre/code.html` vs `app/safety/index.tsx`):**
    - **Diffs:** Hero card adds top row (`verified_user` circular white badge left + dot-indicator verification pill right), Emergency Banner adds red circular `emergency` icon badge left + right `chevron_right`, and Before You Meet / Report rows feature `40×40` `rounded-xl` color-tinted icon squares (`menu_book`, `checklist`, `badge`, `report_problem`, `flag`, `fact_check`).
18. **Settings (`settings_home/code.html`, `appearance/code.html` vs `app/settings/index.tsx`):**
    - **Diffs:** Stitch adds `Appearance` (`Light / Dark / Match system`), `About Extroly`, `Active Sessions`, `Email preferences`, and full-width outlined `Log out` pill button in `error` red.

---

## 3. Assets & Iconography Strategy ("Copy / Create Locally")

### 3.1 Replace All 12 `lh3.googleusercontent.com` URLs + Primitive 4-Shape SVGs
Across all `315` HTML files, every `<img>` tag points to just `12` unique temporary Googleusercontent URLs. Current `apps/mobile/src/shared/assets/illustrations.ts` replaced them with ultra-minimal 3–6 shape geometric `<Svg>` blocks, which makes Hero banners, Welcome slides, Profiles, and Activity cards look stark compared to Stitch's warm editorial style.

**Recommended Strategy (100% offline-bundled, crisp & cohesive `"Crisp Pune Social Atlas"` artwork):**
1. Generate bespoke, high-craft local editorial illustrations + diverse Pune member/host avatars as local `.png`/`.webp` assets in `apps/mobile/assets/illustrations/` and `apps/mobile/assets/portraits/` (using our `image-generator` pipeline matched strictly to `#0037B0` Cobalt, `#00677F` Teal, `#A73400` Warm Terracotta, `#F6FAFE` Ice Blue):
   - **Hero Banners (`4`):** `hero-home-pune.png`, `hero-explore-pune.png`, `hero-communities-pune.png`, `hero-profile-sky.png`
   - **Activity & Category Covers (`8`):** `cover-wellness.png` (Osho Teerth Park sunrise breathwork), `cover-cafes.png` (Vaishali/Third Wave filter coffee & sketching), `cover-sports.png` (Kothrud/Deccan badminton court), `cover-outdoors.png` (Pashan Lake morning birding walk), `cover-board-games.png`, `cover-creative.png`, `cover-books-film.png`, `cover-tech-social.png`
   - **Onboarding Slides (`3`):** `welcome-activity-first.png`, `welcome-local-circle.png`, `welcome-safe-public.png`
   - **Interactive Web Map Backdrop (`1`):** `pune-map-canvas.png` (clean Pune Koregaon Park / FC Road / Deccan / Baner stylized atlas)
   - **Seed Host/Member Portraits (`4`):** `avatar-aarav.png`, `avatar-priya.png`, `avatar-rohan.png`, `avatar-meera.png` (used safely ONLY for seed/demo host overlays or default showcase; real user R2 avatars continue rendering dynamically via `expo-image`)
   - **Crisp Vector Fallbacks (`illustrations.ts`):** Upgrade geometric SVGs alongside `EditorialIllustration.tsx` to render local `Image` artwork smoothly with instant SVG vector fallback under Jest / low-memory environments!

### 3.2 Expand `AppIcon.tsx` from `60` -> All `206` Material Symbols
Inspection of all `315` HTMLs found **`206` unique non-empty Material Symbols names**, while `apps/mobile/src/shared/components/AppIcon.tsx` currently only defines **`60`**, leaving **`156` missing**. Rather than importing heavy web font stylesheets or breaking Jest/offline deterministic SVG rendering, extend `AppIcon.tsx` (splitting glyph tables cleanly if large into `apps/mobile/src/shared/components/iconGlyphs.ts`) with verified 24×24 Material Symbols Outlined & Filled SVG paths for all missing icons needed across consumer + upgrade screens:
- **High-priority MVP & Visual Parity Icons:** `verified_user`, `group`, `info`, `photo_camera`, `photo_library`, `add_photo_alternate`, `chat_bubble_outline`, `person_outline`, `calendar_today`, `calendar_month`, `event_available`, `event_busy`, `directions_run`, `sports_soccer`, `landscape`, `hiking`, `music_note`, `code`, `interests`, `brush`, `restaurant`, `weekend`, `local_fire_department`, `auto_awesome`, `light_mode`, `dark_mode`, `contrast`, `double_arrow`, `more_horiz`, `person_add`, `person_remove`, `person_off`, `person_search`, `mark_chat_unread`, `notifications_none`, `notifications_active`, `checklist`, `badge`, `fact_check`, `report_problem`, `emergency`, `local_police`, `medical_services`, `handshake`, `celebration`, `favorite`, `chat`, `forum`, `content_copy`, `link`, `open_in_new`, `qr_code`, `qr_code_2`, `qr_code_scanner`, `share_location`, `edit_location`, `edit_location_alt`, `wrong_location`, `location_city`, `location_off`, `view_agenda`, `bookmark_remove`, `bookmarks`, `create_new_folder`, `bolt`, `alarm`, `hourglass_top`, `hourglass_empty`, `refresh`, `sync`, `restart_alt`, `download`, `crop`, `rotate_90_degrees_ccw`, `zoom_in`, `flash_auto`, `flip_camera_ios`, `passkey`, `key`, `lock_reset`, `shield_person`, `shield_lock`, `shield_with_heart`, `gavel`, `description`, `support_agent`, `translate`, `palette`, `star`, `reviews`, `workspace_premium`, `payments`, `account_balance`, `credit_card`, `confirmation_number`, `storefront`, `dashboard`, `monitoring`, `pause_circle`, `campaign`, `receipt_long`, `admin_panel_settings`, `health_and_safety`.

---

## 4. Recommended Feature Upgrades & Enhancements (Frontend + Backend)

Below are concrete improvements drawn from both the full `315`-screen Stitch library and product-quality opportunities:

### Tier A — Stitch Visual Parity + Essential Experience Upgrades (Zero Regressions)
1. **Pixel-Faithful Stitch Component & Screen Pass:** Update `Home`, `Explore`, `ExploreMapView.web` + `.native`, `ActivityDetail`, `CreateStep1..3`, `Inbox`, `ChatRoom`, `Profile`, `PersonProfile`, `Communities`, `Notifications`, `SafetyCentre`, `Settings`, `Welcome`, `SignIn`/`SignUp`, `Interests` (`2-column icon grid`), and `FilterBottomSheet` to match Stitch layouts verbatim.
2. **Dark Mode (`appearance/code.html`):** Wire `darkColors` (already present in `tokens.ts`!) to an `AppearanceStore` persisted in `AsyncStorage`, expose **`Light` / `Dark` / `Match system`** under Settings -> Appearance, and sync `expo-system-ui` + StatusBar dynamically.
3. **Interactive Web Map Canvas (`ExploreMapView.web.tsx`):** Replace `"Open the map in Extroly mobile"` placeholder with an interactive illustrated Pune map view (`Free · KP`, `₹150 · Baner`, etc. clickable pins, category chips, recenter, and live `MapPreviewCard`) so web & browser testing works identically to Stitch `explore_map/code.html`.
4. **Rich Empty/Starter Chat Prompts (`chat_empty_state/code.html`):** Inside `chat/[threadId].tsx` when a DM thread has `0` messages, display one-tap icebreaker pills (e.g., `"Going to the Sunday sketch walk?"`, `"Free for coffee this weekend?"`) that populate/send cleanly.
5. **About Extroly, Help/FAQ Search & Active Sessions Stub/Real Management:** Upgrade Settings Legal/Support modals to match `about_extroly`, `faq`, `contact_support`, and optionally real refresh-token session listing (`active_sessions/code.html` backed by existing `sessions` / refresh token table!).

### Tier B — High-Value Social & Discovery Features (From Stitch Phase 2 — Full-Stack FE + BE)
6. **"I'm Free / Spontaneous Mode" (`spontaneous_*` — 10 Stitch screens):**
   - Users toggle live availability (`Right now 3 hrs`, `Tonight`, `This Saturday`, `Custom`) + Mood (`Chill & Coffee`, `Active & Sports`, `Adventurous`, `Food & Chai`) + Privacy scope (`Verified Pune members` vs `My circles & connections`), browse **`Available People`** & **`Spontaneous Feed`**, and launch a **2-tap Quick Plan**.
   - **Backend needed:** New migration + `spontaneous` NestJS module (`user_availability_windows` table with expiry TTL, Geo/Neighborhood scoping, block-predicate enforcement, and quick-plan preset endpoint).
7. **People Discovery Directory (`people_search`, `people_filters`, `suggested_people`, `shared_interests`, `mutual_activities`):**
   - Search members across Pune by shared hobby/interest, neighborhood, or upcoming shared activities, filter safely (honoring `profile_visibility` & bidirectional `blocks`!), and view mutual interests/plans.
   - **Backend needed:** Indexed `GET /discovery/people` endpoint respecting `privacy_settings` (`DISCOVERABLE` / `CONNECTIONS_ONLY`) and block filters + `GET /profiles/:userId/shared-context`.
8. **QR Friend Invites & Shareable Invite Links (`qr_invite`, `invite_friends`, `invite_link`, `invite_landing`, `activity_invitation`):**
   - Personal SVG QR card (`qr_invite/code.html`) + deep-link invite codes (`/invite/:code`) + Activity invitation share sheets.
   - **Backend needed:** `invites` table + `POST /invites`, `GET /invites/:code`, `POST /invites/:code/accept` (auto-creates pending/accepted referral & optional connection request).
9. **Live Meetup Check-In Pass & Activity Waitlist (`activity_check_in`, `activity_waitlist`, `host_participant_management`):**
   - 4-digit + QR Check-in Pass on activity day so hosts can mark attendees `"Checked in"` (strengthening real attendance reliability without public shaming), plus automatic Queue/Waitlist promotion when someone leaves a full activity.
   - **Backend needed:** `check_in_code` + `checked_in_at` on `activity_participations` + `WAITLISTED` participation status & auto-promote transaction on `leave`.
10. **Saved Collections & Community Posts/Chat (`my_collections`, `collection_detail`, `create_collection`, `community_posts`, `community_chat`):**
    - Organize saved activities into named collections (`Weekend Coffee & Sketch`), and enable moderated discussion threads/posts inside Seed Communities!

### Tier C — Monetization, Trust KYC & Admin Operations Console (Stitch Phase 3 & Group 16)
11. **Paid Hosted Experiences & Razorpay/UPI Checkout (`paid_experiences`, `booking_*`, `host_dashboard`, `host_earnings`, `host_payout_settings`):**
    - Fixed-price curated workshops with session schedules, price breakdowns (GST/platform fee), Razorpay/UPI order verification webhook, cancellation/refund policy engine, and host payout ledger.
12. **Star Ratings, Written Reviews & Group Kudos (`rate_host`, `rate_the_experience`, `rate_participants`, `host_reviews`, `my_reviews`):**
    - Transition private attendance feedback into structured Kudos tags + verified reviews *(Note: evaluate against Extroly's anti-clout / anti-dating product principles before exposing public scores)*.
13. **Web Operations & Moderation Admin Console (`apps/admin` — Group 16's 24 HTML screens):**
    - Next.js / React Vite desktop sidebar console using the exact Stitch Tailwind tokens (`admin_dashboard`, `admin_login`, `user_management`, `user_profile_inspection`, `activity_management`, `activity_moderation`, `report_management`, `report_detail`, `suspension_management`, `banned_users`, `community_management`, `notification_management`, `analytics_dashboard`, `admin_audit_logs`).
    - **Backend needed:** Expand `AdminModule` & `ModerationModule` with role-guarded dashboard KPIs, user/activity search & inspection, suspend/ban/lift/unpublish actions, audit log table, and broadcast notifications.

### Tier D — Additional Smart Enhancements Beyond Stitch (To Make Extroly Best-in-Class)
14. **Add-to-Calendar (`.ics` / native Calendar) & Live Countdown Reminder Banner** on joined activity cards and reminder details.
15. **Rich Location Venue Auto-Suggest & Recent Venues** in Create Step 2 (`search_location/code.html`), cutting plan creation time under 45 seconds.
16. **Unread Divider, Reply-to-Message Quote & Typing Indicator Pill** cleanly styled in `chat/[threadId].tsx`.
17. **Biometric / App Lock & Active Session Revocation UI** (`active_sessions/code.html` backed by `GET/DELETE /auth/sessions`).
18. **Smart Conflict Guard & Capacity Alerts** (warn user when joining overlapping plans on the same evening; allow 1-tap share of `"1 spot left"` card to WhatsApp/link).

---

## 5. Signed-Off Product Scope & Architectural Decisions

Original decisions confirmed by the product owner on 2026-12-01 (`all above`, `Tab 4 = Groups`, `both`, `Google OAuth + backend`). The current PRD's Section 21 supersedes the earlier Tab 4 choice in favor of Inbox:

1. **Full Scope Approved Across All Tiers (A + B + C + Admin Console):**
   - **Tier A — 1:1 Stitch Visual & UX Parity:** Rebuild/polish all existing 47 MVP routes (`Splash`, `Welcome`, `Sign In`, `Sign Up`, `OTP`, `Onboarding 4-step with 2-col icon interests + map banner`, `Home`, `Explore`, `Interactive Web & Native Map`, `Activity Detail`, `Create Step 1..3`, `Chat & Inbox`, `Communities`, `Notifications`, `Profile`, `Person Profile`, `Safety Centre`, `Settings`), bespoke generated Pune artwork (`apps/mobile/assets/art/`) & host portraits, all `206` Material Symbols icons in `AppIcon.tsx`, **Dark Mode (`Light / Dark / Match system`)** via `AppearanceStore`, empty DM starter prompts, and active sessions list.
   - **Current Tab 4 = `Inbox`:** `BottomTabBar` uses **`Home | Explore | Create | Inbox | Profile`** with an unread badge and retap-to-top behavior. The Communities directory remains a distinct route and is reachable from Home and Explore; legacy Groups and Inbox URLs redirect to their canonical destinations.
   - **Activity Detail Trust + Engagement (`both`):** Keep Extroly's clear **Bookmark (`bookmark`)** AND Stitch's **Favorite heart (`favorite`)** save/like affordance cleanly, AND display **Verified host badge (`verified`) + Hosted plan count + Community Star Rating (`4.9★` backed by real review aggregates!)**.
   - **Google OAuth (`Sign In` & `Sign Up`):** Render Stitch `"Continue with Google"` pill (`passkey` icon) wired to `POST /auth/oauth/google` supporting verified Google ID tokens in production plus explicit local dev/test mode when `GOOGLE_OAUTH_DEV_MODE=true`.
   - **Tier B — Phase 2 Social Features (FE + BE):**
     - **Spontaneous `"I'm Free"` Mode:** Availability windows (`user_availability_windows`), mood/time selector, live feed, quick plan creation (`spontaneous_*`).
     - **People Discovery Directory:** Search/filter discoverable Pune members by interest/neighborhood, mutual activities & shared interests (`people_*`, `suggested_people`).
     - **QR Friend Invites & Referrals:** Personal SVG QR pass, shareable invite links (`/invites/:code`), friend accept flow (`qr_invite`, `invite_*`, `referral_*`).
     - **Live Check-In Pass & Activity Waitlist:** 4-digit check-in PIN + QR pass + automatic waitlist promotion when full activities have a cancellation.
     - **Saved Collections & Community Posts / Community Chat:** Foldered activity collections + community feed posts & group threads.
   - **Tier C — Phase 3 Paid Experiences, Reviews & Admin Console (FE + BE + `apps/admin`):**
     - **Paid Hosted Experiences + UPI/Razorpay Checkout (test/sandbox & webhook ready) + Host Earnings/Payout Settings + Cancellation/Refund Status.**
     - **Host & Experience Reviews, Star Ratings & Group Kudos (`rate_*`, `write_review`, `host_reviews`, `my_reviews`).**
     - **Identity / Host Verification (`user_verification`, `verification_status`, `host_verification`).**
     - **Internal Operations Admin Web Console (`apps/admin`):** Standalone React+Vite+Tailwind web app matching Group 16's 24 desktop Stitch screens (`admin_dashboard`, `user_management`, `activity_management`, `activity_moderation`, `report_management`, `report_detail`, `suspension_management`, `banned_users`, `community_management`, `reviews_moderation`, `user_verification_queue`, `host_verification`, `notification_management`, `analytics_*`, `booking_analytics`, `revenue_analytics`, `admin_audit_logs`, `system_settings`) backed by new `/admin/*` & `/moderation/*` NestJS endpoints.

---

## 6. Complete `315`-Screen Stitch Inventory & Codebase Mapping (Groups 1–16)

### 1. Splash, Onboarding & Legal Consent

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `splash` | Extroly — Splash | MVP | `(auth)/index.tsx (StartupSplash)` | 0 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `welcome` | Extroly — Welcome | MVP | `(auth)/welcome.tsx` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `about_extroly` | Extroly — About Extroly | MVP | `settings/index.tsx (About / Info sheet)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `onboarding_explore_more` | Extroly — Explore More | MVP | `(auth)/welcome.tsx (Slide 1)` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `onboarding_find_your_people` | Extroly — Find Your People | MVP | `(auth)/welcome.tsx (Slide 2)` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `onboarding_make_plans` | Extroly — Make Plans | MVP | `(auth)/welcome.tsx (Slide 3)` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `onboarding_join_the_circle` | Extroly — Join the Circle | MVP | `(auth)/welcome.tsx (CTA state)` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `terms_of_service` | Extroly — Terms of Service | MVP | `src/features/auth/components/LegalSheet.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `terms_privacy_consent` | Extroly — Terms & Privacy Consent | MVP | `(auth)/sign-up.tsx (Consent checkbox + LegalSheet)` | 6 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `privacy_policy` | Extroly — Privacy Policy | MVP | `src/features/auth/components/LegalSheet.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `community_guidelines` | Extroly — Community Guidelines | MVP | `src/features/auth/components/LegalSheet.tsx` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |

### 2. Authentication & Security

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `sign_up` | Extroly — Sign Up | MVP (Email only; Google OAuth Phase 2) | `(auth)/sign-up.tsx` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `sign_in` | Extroly — Sign In | MVP (Email only; Google/Apple Phase 2) | `(auth)/sign-in.tsx` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `email_verification` | Extroly — Check Your Email | MVP | `(auth)/verify-otp.tsx` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `otp_verification` | Extroly — OTP Verification | MVP | `(auth)/verify-otp.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `forgot_password` | Extroly — Forgot Password | MVP | `(auth)/forgot-password.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `reset_password` | Extroly — Reset Password | MVP | `(auth)/forgot-password.tsx (Step 2)` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `password_reset_success` | Extroly — Password Reset Success | MVP | `(auth)/forgot-password.tsx -> sign-in banner` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `change_password` | Extroly — Change Password | MVP | `settings/change-password.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `logout_confirmation` | Extroly — Logout Confirmation | MVP | `settings/index.tsx (ConfirmDialog)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `security_settings` | Extroly — Security Settings | MVP | `settings/index.tsx (Account Security group)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `session_expired` | Extroly — Session Expired | MVP | `(auth)/sign-in.tsx (Session expired AuthAlert)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `unauthorized` | Extroly — Unauthorized | MVP | `(auth)/under-18.tsx / auth gate` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `account_verification` | Extroly — Account Verification | Phase 2 | Not implemented | 5 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `active_sessions` | Extroly — Active Sessions | Phase 2 | Not implemented | 3 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |

### 3. Profile Setup & Preferences

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `setup_about_you` | Extroly — About You | MVP (Step 1) | `(onboarding)/about-you.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_add_profile_photo` | Extroly — Add Profile Photo | MVP (Step 1) | `(onboarding)/about-you.tsx / profile edit` | 6 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_choose_your_interests` | Extroly — Choose Your Interests | MVP (Step 2) | `(onboarding)/interests.tsx` | 12 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_location_setup` | Extroly — Location Setup | MVP (Step 3) | `(onboarding)/neighborhood.tsx` | 4 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_location_permission` | Extroly — Location Permission | MVP (Step 3 pre-prompt) | `Neighborhood / LocationPermissionModal` | 6 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_profile_preview` | Extroly — Profile Preview | MVP (Step 4) | `(onboarding)/preview.tsx` | 6 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_profile_completion_success` | Extroly — Profile Complete | MVP (Step 4) | `(onboarding)/preview.tsx -> /(tabs)` | 2 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_social_preferences` | Extroly — Social Preferences | MVP (Optional Progressive) | `profile/edit.tsx (Social & Activity Prefs)` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_availability_preferences` | Extroly — Availability Preferences | MVP (Optional Progressive) | `profile/edit.tsx (Availability Prefs)` | 7 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_activity_preferences` | Extroly — Activity Preferences | MVP (Optional Progressive) | `profile/edit.tsx (Preferences section)` | 8 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `setup_interest_details` | Extroly — Interest Details | Phase 2 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `setup_choose_your_language` | Extroly — Choose Your Language | Future (Multi-language) | Not implemented | 4 icons, 0 imgs | Future localization / enhancement |
| `edit_profile` | Extroly — Edit Profile | MVP | `profile/edit.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `edit_bio` | Extroly — Edit Bio | MVP | `profile/edit.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `edit_interests` | Extroly — Edit Interests | MVP | `profile/edit.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `edit_activity_preferences` | Extroly — Edit Activity Preferences | MVP (Optional) | `profile/edit.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `edit_availability` | Extroly — Edit Availability | MVP (Optional) | `profile/edit.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `edit_location_preferences` | Extroly — Edit Location Preferences | MVP | `settings/privacy.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `change_profile_photo` | Extroly — Change Profile Photo | MVP | `(tabs)/profile.tsx & profile/edit.tsx` | 4 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `profile_completion` | Extroly — Profile Completion | MVP | `(tabs)/profile.tsx (CompletionProgressCard)` | 6 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `profile_preview` | Extroly — Profile Preview | MVP | `(onboarding)/preview.tsx / people/[userId].tsx` | 4 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `profile_visibility` | Extroly — Profile Visibility | MVP | `settings/privacy.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `choose_city` | Extroly — Choose City | MVP (Pune launch; multi-city later) | `(tabs)/index.tsx (NeighborhoodPickerSheet — Pune only MVP)` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `appearance` | Extroly — Appearance | Phase 2 (Dark mode tokens ready) | Not implemented | 4 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `language` | Extroly — Language | Future | Not implemented | 2 icons, 0 imgs | Future localization / enhancement |

### 4. Home, Feed & Explore Discovery

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `home` | Extroly — Home | MVP | `(tabs)/index.tsx` | 16 icons, 6 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `explore` | Extroly — Explore | MVP | `(tabs)/explore.tsx` | 11 icons, 5 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `category_landing` | Extroly — Categories | MVP | `(tabs)/index.tsx & (tabs)/explore.tsx` | 8 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `category_detail` | Extroly — Food & Coffee | MVP | `(tabs)/explore.tsx?categorySlug=...` | 2 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `recommended_for_you` | Extroly — Recommended for You | MVP (Rule-based) | `(tabs)/index.tsx (Recommended for You)` | 3 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `nearby_activities` | Extroly — Nearby Activities | MVP | `(tabs)/index.tsx (Plans Near You)` | 2 icons, 4 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `trending_activities` | Extroly — Trending Activities | MVP | `(tabs)/index.tsx (Trending in Pune)` | 3 icons, 4 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `today_s_activities` | Extroly — Today's Activities | MVP | `(tabs)/index.tsx (Happening Today)` | 2 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `tonight_s_activities` | Extroly — Tonight's Activities | MVP | `(tabs)/explore.tsx (Tonight filter)` | 2 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `this_weekend` | Extroly — This Weekend | MVP | `(tabs)/explore.tsx (Weekend filter)` | 2 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `free_activities` | Extroly — Free Activities | MVP | `(tabs)/explore.tsx (Free filter)` | 2 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `search_results` | Extroly — Search Results | MVP | `(tabs)/explore.tsx` | 6 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `search_location` | Extroly — Search Location | MVP | `NeighborhoodPickerSheet.tsx / explore search` | 6 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_search_results` | Extroly — Activity Search Results | MVP | `(tabs)/explore.tsx` | 4 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_search_empty_state` | Extroly — No Results Found | MVP | `(tabs)/explore.tsx (EmptyState)` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_search_loading_error` | Extroly — Search Loading & Error | MVP | `(tabs)/explore.tsx (SkeletonLoader / Error)` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `filter_bottom_sheet` | Extroly — Filter Plans | MVP | `FilterBottomSheet.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `sort_results` | Extroly — Sort Results | MVP | `SortBottomSheet.tsx` | 8 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `search_suggestions` | Extroly — Search Suggestions | Phase 2 | Not implemented | 6 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |

### 5. EXTROLY Map & Location Privacy

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `explore_map` | Extroly — Explore Map | MVP (Activity Pins only) | `src/features/map/components/ExploreMapView.*` | 13 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `map_activity_preview` | Extroly — Map Activity Preview | MVP | `src/features/map/components/MapPreviewCard.tsx` | 6 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `map_filter` | Extroly — Map Filter | MVP | `FilterBottomSheet.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `location_details` | Extroly — Location Details | MVP | `VenuePinPickerModal.tsx / directions.tsx` | 3 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `meeting_point` | Extroly — Meeting Point | MVP (Revealed after join) | `activities/[id]/index.tsx (MeetupGateCard) + directions.tsx` | 5 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `change_meeting_point` | Extroly — Change Meeting Point | MVP (Host) | `activities/[id]/edit.tsx` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `directions` | Extroly — Directions | MVP (External maps handoff for confirmed attendees) | `activities/[id]/directions.tsx` | 6 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `location_permission` | Extroly — Location Permission | MVP | `LocationPermissionModal.tsx` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `location_permission_denied` | Extroly — Location Permission Denied | MVP | `ExploreMapView / Settings privacy` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `location_privacy` | Extroly — Location Privacy | MVP | `settings/privacy.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `location_unavailable` | Extroly — Location Unavailable | MVP | `ExploreMapView / VenuePinPickerModal` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |

### 6. Activities, Participation & Lifecycle

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `create_activity` | Extroly — Create Activity | MVP | `(tabs)/create-trigger.tsx -> create/step-1.tsx` | 12 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `create_step_1_details` | Extroly — Create Step 1 | MVP | `activities/create/step-1.tsx` | 5 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `create_step_2_schedule` | Extroly — Create Step 2 | MVP | `activities/create/step-2.tsx` | 8 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `create_step_3_participation` | Extroly — Create Step 3 | MVP | `activities/create/step-3.tsx` | 5 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `preview_activity` | Extroly — Preview Activity | MVP | `activities/create/preview.tsx` | 9 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_detail` | Extroly — Activity Detail | MVP | `activities/[id]/index.tsx` | 9 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_rules` | Extroly — Activity Rules | MVP | `activities/[id]/index.tsx (Host guidelines)` | 5 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_join_confirmation` | Extroly — Confirm Join | MVP | `SafetyChecklistSheet.tsx / RequestJoinSheet.tsx` | 5 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `request_to_join` | Extroly — Request to Join | MVP | `RequestJoinSheet.tsx` | 3 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `request_submitted` | Extroly — Request Submitted | MVP | `activities/[id]/index.tsx (Pending banner + toast)` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `join_request_pending` | Extroly — Join Request Pending | MVP | `activities/[id]/index.tsx (Pending banner)` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `request_rejected` | Extroly — Request Not Approved | MVP | `notifications/index.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `join_success` | Extroly — Join Success | MVP | `activities/[id]/index.tsx (JoinSuccessSheet)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `join_failed` | Extroly — Join Failed | MVP | `activities/[id]/index.tsx (Toast / Full Race dialog)` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `accept_request` | Extroly — Request Accepted | MVP (Host) | `activities/[id]/participants.tsx` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `reject_request` | Extroly — Request Declined | MVP (Host) | `activities/[id]/participants.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `participant_list` | Extroly — Participant List | MVP | `activities/[id]/participants.tsx` | 3 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `participant_profile_preview` | Extroly — Participant Preview | MVP | `people/[userId].tsx` | 3 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_full` | Extroly — Activity Full | MVP | `activities/[id]/index.tsx (Full state)` | 2 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_updated` | Extroly — Activity Updated | MVP | `activities/[id]/edit.tsx + toast` | 5 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_cancelled` | Extroly — Activity Cancelled | MVP | `activities/[id]/index.tsx (Cancelled banner)` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `cancel_participation` | Extroly — Cancel Participation | MVP | `CancelReasonSheet.tsx / Leave dialog` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `cancellation_confirmation` | Extroly — Cancellation Confirmed | MVP | `activities/[id]/index.tsx (Toast + status update)` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_completed` | Extroly — Activity Completed | MVP | `activities/[id]/recap.tsx` | 3 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_feedback` | Extroly — Activity Feedback | MVP (Private quality feedback) | `activities/[id]/index.tsx (FeedbackForm modal)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_visibility` | Extroly — Activity Visibility | Phase 2 (Invite-only toggle) | Not implemented | 1 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `activity_waitlist` | Extroly — Activity Waitlist | Phase 2 | Not implemented | 1 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `activity_ready` | Extroly — Activity Ready | Phase 2 | Not implemented | 10 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `activity_check_in` | Extroly — Activity Check-in | Phase 2 (QR/4-digit check-in) | Not implemented | 6 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `attendance_reliability` | Extroly — Attendance Reliability | Phase 2 (Public badge; silent in MVP) | Not implemented | 5 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `activity_invitation` | Extroly — Activity Invitation | Phase 2 | Not implemented | 1 icons, 2 imgs | Phase 2 feature candidate (FE + BE) |
| `select_participants` | Extroly — Select Participants | Phase 2 | Not implemented | 3 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |

### 7. Spontaneous Social Discovery (Phase 2)

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `spontaneous_live_feed` | Extroly — Spontaneous Plans Feed | Phase 2 | Not implemented | 3 icons, 2 imgs | Phase 2 feature candidate (FE + BE) |
| `spontaneous_available_people` | Extroly — Available People | Phase 2 | Not implemented | 3 icons, 2 imgs | Phase 2 feature candidate (FE + BE) |
| `spontaneous_choose_mood` | Extroly — Choose Activity Mood | Phase 2 | Not implemented | 8 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `spontaneous_choose_time` | Extroly — Choose Availability Time | Phase 2 | Not implemented | 9 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `spontaneous_availability_settings` | Extroly — Availability Settings | Phase 2 | Not implemented | 3 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `spontaneous_availability_expired` | Extroly — Availability Expired | Phase 2 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `spontaneous_create_quick_plan` | Extroly — Create Quick Plan | Phase 2 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `spontaneous_quick_plan_preview` | Extroly — Quick Plan Preview | Phase 2 | Not implemented | 6 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `spontaneous_quick_plan_published` | Extroly — Quick Plan Published | Phase 2 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `availability_privacy` | Extroly — Availability Privacy | Phase 2 | Not implemented | 1 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |

### 8. People Discovery & Connections

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `person_profile` | Extroly — Person Profile | MVP (Co-participant context) | `people/[userId].tsx` | 5 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `connection_profile` | Extroly — Connection Profile | MVP | `people/[userId].tsx` | 5 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `connections_list` | Extroly — Connections | MVP | `connections/index.tsx` | 6 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `connection_requests` | Extroly — Connection Requests | MVP | `connections/index.tsx (Pending requests tabs)` | 1 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `connection_request_received` | Extroly — Connection Request Received | MVP | `connections/index.tsx` | 4 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `connection_request_sent` | Extroly — Connection Request Sent | MVP | `connections/index.tsx (Sent tab) / people/[userId].tsx` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `send_connection_request` | Extroly — Send Connection Request | MVP | `people/[userId].tsx` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `connection_removed` | Extroly — Connection Removed | MVP | `Toast feedback` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `remove_connection` | Extroly — Remove Connection | MVP | `connections/index.tsx / people/[userId].tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `shared_interests` | Extroly — Shared Interests | MVP | Not implemented | 5 icons, 1 imgs | Future localization / enhancement |
| `mutual_activities` | Extroly — Mutual Activities | MVP | Not implemented | 1 icons, 1 imgs | Future localization / enhancement |
| `user_unavailable` | Extroly — User Unavailable | MVP | `people/[userId].tsx (Unavailable empty state)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `people_search` | Extroly — People Search | Phase 2 | Not implemented | 5 icons, 2 imgs | Phase 2 feature candidate (FE + BE) |
| `people_filters` | Extroly — People Filters | Phase 2 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `suggested_people` | Extroly — Suggested People | Phase 2 | Not implemented | 3 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |

### 9. Messaging & Activity Chats

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `messages` | Extroly — Messages | MVP (Tab 4: Inbox) | `(tabs)/inbox.tsx` | 9 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_chat` | Extroly — Activity Chat | MVP | `chat/[threadId].tsx (ACTIVITY_GROUP)` | 5 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_chat_preview` | Extroly — Activity Chat Preview | MVP | `chat/[threadId].tsx` | 4 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `group_chat` | Extroly — Group Chat | MVP | `chat/[threadId].tsx` | 5 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `group_chat_details` | Extroly — Group Chat Details | MVP | `activities/[id]/index.tsx & participants.tsx` | 7 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `group_members` | Extroly — Group Members | MVP | `activities/[id]/participants.tsx` | 3 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `group_member_added` | Extroly — Group Member Added | MVP | `MessageBubble SYSTEM message` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `individual_chat` | Extroly — Direct Chat | MVP (Connections only) | `chat/[threadId].tsx (DIRECT)` | 6 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `chat_room` | Extroly — Chat Room | MVP | `chat/[threadId].tsx` | 5 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `new_message` | Extroly — New Message | MVP | `chat/new.tsx` | 5 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `new_chat_select_person` | Extroly — Select Person | MVP | `chat/new.tsx` | 2 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `message_failed` | Extroly — Message Failed | MVP | `MessageBubble.tsx (Retry button)` | 3 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `mute_conversation` | Extroly — Mute Conversation | MVP | `MuteDurationSheet.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `chat_empty_state` | Extroly — Chat Empty State | MVP | `chat/[threadId].tsx (Empty prompt starters)` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `message_request` | Extroly — Message Requests | Phase 2 | Not implemented | 3 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `message_request_detail` | Extroly — Message Request Detail | Phase 2 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `shared_media` | Extroly — Shared Media | Phase 2 | Not implemented | 2 icons, 6 imgs | Phase 2 feature candidate (FE + BE) |

### 10. Communities

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `communities` | Extroly — Communities | MVP (Curated seed list) | `communities/index.tsx` | 13 icons, 4 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `community_preview` | Extroly — Community Preview | MVP | `communities/[id].tsx` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `community_activities` | Extroly — Community Activities | MVP | `communities/[id].tsx` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `community_members` | Extroly — Community Members | MVP | `communities/[id].tsx (Members preview)` | 4 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `community_rules` | Extroly — Community Rules | MVP | `communities/[id].tsx (Guidelines)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `join_community` | Extroly — Join Community | MVP | `communities/[id].tsx / CommunityCard` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `leave_community` | Extroly — Leave Community | MVP | `communities/[id].tsx (ConfirmDialog)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `leave_confirmation` | Extroly — Left Community | MVP | `Toast feedback` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `community_empty_state` | Extroly — Community Empty State | MVP | `communities/[id].tsx (Empty plans state)` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `my_communities` | Extroly — My Communities | MVP | `communities/index.tsx?mine=true` | 3 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `create_community` | Extroly — Create Community | Phase 2 | Not implemented | 1 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `create_community_details` | Extroly — Create Community Details | Phase 2 | Not implemented | 1 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `edit_community` | Extroly — Edit Community | Phase 2 | Not implemented | 1 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `community_cover_upload` | Extroly — Community Cover Upload | Phase 2 | Not implemented | 2 icons, 4 imgs | Phase 2 feature candidate (FE + BE) |
| `community_admins` | Extroly — Community Admins | Phase 2 | Not implemented | 2 icons, 2 imgs | Phase 2 feature candidate (FE + BE) |
| `community_posts` | Extroly — Community Posts | Phase 2 | Not implemented | 4 icons, 3 imgs | Phase 2 feature candidate (FE + BE) |
| `community_chat` | Extroly — Community Chat | Phase 2 | Not implemented | 4 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `community_invite` | Extroly — Community Invite | Phase 2 | Not implemented | 1 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `community_settings` | Extroly — Community Settings | Phase 2 | Not implemented | 7 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `saved_communities` | Extroly — Saved Communities | Phase 2 | Not implemented | 3 icons, 3 imgs | Phase 2 feature candidate (FE + BE) |

### 11. Notifications & Reminders

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `notifications` | Extroly — Notifications | MVP | `notifications/index.tsx` | 9 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `notification_detail` | Extroly — Notification Detail | MVP | `notifications/index.tsx -> deepLinkPath` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `notification_empty_state` | Extroly — Notification Empty State | MVP | `notifications/index.tsx (EmptyState)` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `notification_preferences` | Extroly — Notification Preferences | MVP | `settings/notifications.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `notification_settings` | Extroly — Notification Settings | MVP | `settings/notifications.tsx` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `push_permission_explanation` | Extroly — Push Permission Explanation | MVP | `src/shared/hooks/usePushAndDeepLinks.ts` | 5 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `email_preferences` | Extroly — Email Preferences | MVP | `settings/notifications.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activity_reminder_details` | Extroly — Activity Reminder | MVP | `notifications/reminder/[activityId].tsx` | 5 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `reminder_detail` | Extroly — Reminder Detail | MVP | `notifications/reminder/[activityId].tsx` | 5 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `join_approval_notification` | Extroly — Join Approval Notification | MVP | `notifications/index.tsx` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `join_request_notification` | Extroly — Join Request Notification | MVP | `notifications/index.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `connection_request_notification` | Extroly — Connection Request Notification | MVP | `notifications/index.tsx` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `community_notification` | Extroly — Community Notification | MVP (Activity alerts) | `notifications/index.tsx` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `booking_notification` | Extroly — Booking Notification | Phase 3 | Not implemented | 2 icons, 1 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |

### 12. Profile, Personal Activities, Saved & Settings

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `profile` | Extroly — Profile | MVP (Tab 5) | `(tabs)/profile.tsx` | 11 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `my_activities` | Extroly — My Activities | MVP | `profile/my-activities.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activities_i_created` | Extroly — Activities I Created | MVP | `profile/my-activities.tsx (Created tab)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `activities_i_joined` | Extroly — Activities I Joined | MVP | `profile/my-activities.tsx (Upcoming tab)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `past_activities` | Extroly — Past Activities | MVP | `profile/my-activities.tsx (Past tab)` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `saved_activities` | Extroly — Saved Activities | MVP | `saved/index.tsx` | 6 icons, 3 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `remove_saved_activity` | Extroly — Remove Saved Activity | MVP | `saved/index.tsx (Toggle/Undo toast)` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `saved_empty_state` | Extroly — Saved Empty State | MVP | `saved/index.tsx (EmptyState)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `settings_home` | Extroly — Settings Home | MVP | `settings/index.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `account_settings` | Extroly — Account Settings | MVP | `settings/index.tsx & profile/edit.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `privacy_settings` | Extroly — Privacy Settings | MVP | `settings/privacy.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `delete_account` | Extroly — Delete Account | MVP | `settings/delete-account.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `delete_confirmation` | Extroly — Delete Confirmation | MVP | `settings/delete-account.tsx (ConfirmDialog)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `help_centre` | Extroly — Help Centre | MVP | `settings/index.tsx (Legal/Help Sheet)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `faq` | Extroly — FAQ | MVP | `settings/index.tsx (Legal/Help Sheet)` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `contact_support` | Extroly — Contact Support | MVP | `settings/index.tsx (mailto link)` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `my_collections` | Extroly — My Collections | Phase 2 | Not implemented | 3 icons, 6 imgs | Phase 2 feature candidate (FE + BE) |
| `collection_detail` | Extroly — Collection Detail | Phase 2 | Not implemented | 4 icons, 3 imgs | Phase 2 feature candidate (FE + BE) |
| `create_collection` | Extroly — Create Collection | Phase 2 | Not implemented | 2 icons, 3 imgs | Phase 2 feature candidate (FE + BE) |

### 13. Safety, Trust, Reporting & Verification

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `safety_centre` | Extroly — Safety Centre | MVP | `safety/index.tsx` | 12 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `safety_settings` | Extroly — Safety Settings | MVP | `settings/privacy.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `safety_tips_before_joining` | Extroly — Safety Tips Before Joining | MVP | `SafetyChecklistSheet.tsx / safety/meet-safely.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `meet_safely_guide` | Extroly — Meet Safely Guide | MVP | `safety/meet-safely.tsx` | 5 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `emergency_information` | Extroly — Emergency Information | MVP | `safety/emergency.tsx` | 6 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `block_user` | Extroly — Block User | MVP | `people/[userId].tsx / chat/[threadId].tsx (ConfirmDialog)` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `blocked_users` | Extroly — Blocked Users | MVP | `safety/blocked-users.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `blocked_user_profile` | Extroly — Blocked User Profile | MVP | `people/[userId].tsx (Blocked state)` | 5 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `report_activity` | Extroly — Report Activity | MVP | `safety/report.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `report_community` | Extroly — Report Community | MVP | `safety/report.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `report_conversation` | Extroly — Report Conversation | MVP | `safety/report.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `report_details` | Extroly — Report Details | MVP | `safety/report.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `report_host` | Extroly — Report Host | MVP | `safety/report.tsx` | 3 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `report_reason` | Extroly — Report Reason | MVP | `safety/report.tsx` | 1 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `report_submitted` | Extroly — Report Submitted | MVP | `safety/report.tsx -> moderation-status.tsx` | 4 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `report_user` | Extroly — Report User | MVP | `safety/report.tsx` | 6 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `incident_report` | Extroly — Incident Report | MVP | `safety/emergency.tsx / safety/report.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `moderation_status` | Extroly — Moderation Status | MVP | `safety/moderation-status.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `user_verification` | Extroly — User Verification | Phase 3 (Paid hosts only; no Aadhaar in MVP) | Not implemented | 3 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `verification_status` | Extroly — Verification Status | Phase 2/3 | Not implemented | 4 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |

### 14. Paid Hosted Experiences, Bookings & Reviews (Phase 3)

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `experiences_discovery` | Extroly — Experiences Discovery | Phase 3 | Not implemented | 5 icons, 2 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `hosted_experience_details` | Extroly — Hosted Experience Details | Phase 3 | Not implemented | 4 icons, 2 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `paid_experiences` | Extroly — Paid Experiences | Phase 3 | Not implemented | 1 icons, 2 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `saved_experiences` | Extroly — Saved Experiences | Phase 3 | Not implemented | 4 icons, 2 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `create_hosted_experience` | Extroly — Create Hosted Experience | Phase 3 | Not implemented | 1 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `my_hosted_experiences` | Extroly — My Hosted Experiences | Phase 3 | Not implemented | 4 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `experience_schedule` | Extroly — Experience Schedule | Phase 3 | Not implemented | 1 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `experience_check_in` | Extroly — Experience Check-in | Phase 3 | Not implemented | 2 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `experience_completed` | Extroly — Experience Completed | Phase 3 | Not implemented | 2 icons, 1 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_profile` | Extroly — Host Profile | Phase 2/3 | Not implemented | 3 icons, 2 imgs | Phase 2 feature candidate (FE + BE) |
| `host_search` | Extroly — Host Search | Phase 3 | Not implemented | 4 icons, 2 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_dashboard` | Extroly — Host Dashboard | Phase 3 | Not implemented | 7 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_earnings` | Extroly — Host Earnings | Phase 3 | Not implemented | 2 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_experience_listings` | Extroly — Host Listings | Phase 3 | Not implemented | 2 icons, 2 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_participant_management` | Extroly — Host Participant Management | Phase 3 | Not implemented | 1 icons, 1 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_payout_settings` | Extroly — Host Payout Settings | Phase 3 | Not implemented | 3 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_reviews` | Extroly — Host Reviews | Phase 3 | Not implemented | 2 icons, 1 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_schedule_management` | Extroly — Host Schedule Management | Phase 3 | Not implemented | 2 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_verification_details` | Extroly — Host Verification | Phase 3 | Not implemented | 5 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `my_bookings` | Extroly — My Bookings | Phase 3 | Not implemented | 2 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `booking_summary` | Extroly — Booking Summary | Phase 3 | Not implemented | 1 icons, 1 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `booking_details` | Extroly — Booking Details | Phase 3 | Not implemented | 2 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `booking_confirmation` | Extroly — Booking Confirmation | Phase 3 | Not implemented | 2 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `booking_cancel` | Extroly — Cancel Booking | Phase 3 | Not implemented | 1 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `payment_method` | Extroly — Payment Method | Phase 3 | Not implemented | 5 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `payment_processing` | Extroly — Payment Processing | Phase 3 | Not implemented | 1 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `payment_success` | Extroly — Payment Success | Phase 3 | Not implemented | 1 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `payment_failed` | Extroly — Payment Failed | Phase 3 | Not implemented | 1 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `refund_status` | Extroly — Refund Status | Phase 3 | Not implemented | 4 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `rate_host` | Extroly — Rate Host | Phase 2/3 | Not implemented | 2 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `rate_participants` | Extroly — Rate Participants | Phase 2/3 | Not implemented | 1 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `rate_the_experience` | Extroly — Rate the Experience | Phase 3 | Not implemented | 3 icons, 1 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `write_review` | Extroly — Write Review | Phase 2/3 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `review_preview` | Extroly — Review Preview | Phase 2/3 | Not implemented | 4 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `review_submitted` | Extroly — Review Submitted | Phase 2/3 | Not implemented | 3 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `my_reviews` | Extroly — My Reviews | Phase 2/3 | Not implemented | 1 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |

### 15. Invites, Referrals, Media & Shared System States

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `camera_capture` | Extroly — Camera Capture | MVP | `expo-image-picker camera` | 3 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `image_picker` | Extroly — Image Picker | MVP | `expo-image-picker native sheet` | 4 icons, 8 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `image_crop` | Extroly — Image Crop | MVP | `expo-image-manipulator / native crop` | 4 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `image_preview` | Extroly — Image Preview | MVP | `step-1.tsx / profile/edit.tsx preview` | 1 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `photo_gallery` | Extroly — Photo Gallery | MVP | `N/A (media gallery viewer)` | 5 icons, 5 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `media_preview` | Extroly — Media Preview | Phase 2 | Not implemented | 2 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `remove_image_confirmation` | Extroly — Remove Image Confirmation | MVP | `step-1.tsx / change photo remove` | 2 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `upload_progress` | Extroly — Upload Progress | MVP | `step-1.tsx / profile.tsx upload indicator` | 0 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `upload_failed` | Extroly — Upload Failed | MVP | `step-1.tsx / profile.tsx upload error` | 3 icons, 1 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `initial_loading` | Extroly — Initial Loading | MVP | `StartupSplash.tsx / SkeletonLoader.tsx` | 0 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `refreshing` | Extroly — Refreshing | MVP | `RefreshControl across feeds` | 1 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `pagination_loading` | Extroly — Pagination Loading | MVP | `FlatList ListFooterComponent spinner` | 1 icons, 2 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `form_submission` | Extroly — Form Submitting | MVP | `Button loading state` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `success_confirmation` | Extroly — Success | MVP | `ToastBanner / PublishSuccessSheet` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `validation_error` | Extroly — Validation Error | MVP | `TextInputField.tsx inline error` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `no_data` | Extroly — No Data | MVP | `EmptyState.tsx` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `no_internet` | Extroly — No Internet | MVP | `OfflineStatusBanner.tsx & NetworkErrorBanner.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `server_unavailable` | Extroly — Server Unavailable | MVP | `StateWrapper.tsx / RootErrorBoundary.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `maintenance_mode` | Extroly — Maintenance Mode | MVP | `NetworkErrorBanner / Maintenance state` | 2 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `retry` | Extroly — Retry | MVP | `NetworkErrorBanner.tsx / EmptyState.tsx` | 3 icons, 0 imgs | Visual/UX 1:1 Stitch alignment & local assets |
| `invite_friends` | Extroly — Invite Friends | Phase 2 | Not implemented | 5 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `invite_contacts` | Extroly — Invite Contacts | Phase 2 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `invite_link` | Extroly — Invite Link | Phase 2 | Not implemented | 4 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `invite_landing` | Extroly — You’re Invited | Phase 2 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `invite_accepted` | Extroly — Invite Accepted | Phase 2 | Not implemented | 1 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `qr_invite` | Extroly — QR Invite | Phase 2 | Not implemented | 2 icons, 0 imgs | Phase 2 feature candidate (FE + BE) |
| `referral_rewards` | Extroly — Referral Rewards | Phase 3 | Not implemented | 3 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `referral_history` | Extroly — Referral History | Phase 3 | Not implemented | 1 icons, 0 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |

### 16. Internal Operations & Admin Console

| Stitch Folder | HTML Title | PRD Phase | Current App Mapping | Icons / Images | Action Needed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `admin_login` | Extroly Admin — Sign In | MVP Ops | Not implemented | 3 icons, 0 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `admin_dashboard` | Extroly Admin — Dashboard | MVP Ops (Lean) | Not implemented | 20 icons, 1 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `report_management` | Extroly Admin — Report Management | MVP Ops | Not implemented | 17 icons, 1 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `report_detail` | Extroly Admin — Report Detail | MVP Ops | Not implemented | 18 icons, 1 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `safety_incident_management` | Extroly Admin — Safety Incident Management | MVP Ops | Not implemented | 17 icons, 1 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `user_management` | Extroly Admin — User Management | MVP Ops | Not implemented | 19 icons, 3 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `user_profile_inspection` | Extroly Admin — User Profile Inspection | MVP Ops | Not implemented | 18 icons, 1 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `suspension_management` | Extroly Admin — Suspension Management | MVP Ops | Not implemented | 17 icons, 1 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `banned_users` | Extroly Admin — Banned Users | MVP Ops | Not implemented | 17 icons, 1 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `activity_management` | Extroly Admin — Activity Management | MVP Ops | Not implemented | 17 icons, 4 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `activity_moderation` | Extroly Admin — Activity Moderation | MVP Ops | Not implemented | 19 icons, 1 imgs | Admin Web Console (API `/admin/*` exists; UI missing) |
| `admin_audit_logs` | Extroly Admin — Audit Logs | Phase 2 Ops | Not implemented | 17 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `community_management` | Extroly Admin — Community Management | Phase 2 Ops | Not implemented | 17 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `analytics_dashboard` | Extroly Admin — Analytics Dashboard | Phase 2 Ops | Not implemented | 21 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `activity_analytics` | Extroly Admin — Activity Analytics | Phase 2 Ops | Not implemented | 18 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `user_growth_analytics` | Extroly Admin — User Growth Analytics | Phase 2 Ops | Not implemented | 18 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `notification_management` | Extroly Admin — Notification Management | Phase 2 Ops | Not implemented | 17 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `reviews_moderation` | Extroly Admin — Reviews Moderation | Phase 2/3 Ops | Not implemented | 17 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
| `host_management` | Extroly Admin — Host Management | Phase 3 Ops | Not implemented | 17 icons, 3 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `host_verification` | Extroly Admin — Host Verification | Phase 3 Ops | Not implemented | 18 icons, 1 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `user_verification_queue` | Extroly Admin — User Verification Queue | Phase 3 Ops | Not implemented | 17 icons, 3 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `booking_analytics` | Extroly Admin — Booking Analytics | Phase 3 Ops | Not implemented | 18 icons, 1 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `revenue_analytics` | Extroly Admin — Revenue Analytics | Phase 3 Ops | Not implemented | 18 icons, 1 imgs | Phase 3 paid/verification/admin feature (FE + BE + infra) |
| `system_settings` | Extroly Admin — System Settings | Phase 2 Ops | Not implemented | 17 icons, 1 imgs | Phase 2 feature candidate (FE + BE) |
