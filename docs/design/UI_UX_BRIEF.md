# EXTROLY — UI/UX Design Brief

> **Tagline:** *Create your own circle.*  
> **Document Path:** `docs/design/UI_UX_BRIEF.md`  
> **Status:** Draft v1.0 — Ready for Design & Founder Review  
> **Authoritative Baselines:** [PRD.md](../product/PRD.md) (`Draft v1.0`), [TRD.md](../technical/TRD.md) (`Draft v1.0`), [APP_FLOW.md](../product/APP_FLOW.md) (`Draft v1.0`), [extroly_design_system.md](stitch_application_ui_redesign/extroly_design_system.md), [Stitch Design Index](README.md)  
> **Platform:** Android & iOS (React Native + Expo Dev Build + Expo Router + Mapbox)  
> **Initial Market:** Pune, India (`390 × 844` baseline canvas)  
> **Prepared On:** November 26, 2026

---

## Table of Contents

1. [Document Overview](#1-document-overview)
2. [Product and Brand Identity](#2-product-and-brand-identity)
3. [Design Principles](#3-design-principles)
4. [Stitch Reference Inventory](#4-stitch-reference-inventory)
5. [Visual Direction](#5-visual-direction)
6. [Brand Usage](#6-brand-usage)
7. [Design Tokens](#7-design-tokens)
8. [Typography](#8-typography)
9. [Spacing and Layout](#9-spacing-and-layout)
10. [Shape and Elevation](#10-shape-and-elevation)
11. [Reusable Components](#11-reusable-components)
12. [Screen-by-Screen Design Specifications](#12-screen-by-screen-design-specifications)
13. [Activity Card System](#13-activity-card-system)
14. [Map UX](#14-map-ux)
15. [Illustration and Iconography](#15-illustration-and-iconography)
16. [Motion and Interaction](#16-motion-and-interaction)
17. [Responsive Behavior](#17-responsive-behavior)
18. [Accessibility](#18-accessibility)
19. [Design Consistency Checklist](#19-design-consistency-checklist)
20. [Reference-to-Screen Mapping](#20-reference-to-screen-mapping)
21. [Missing Design Assets](#21-missing-design-assets)
22. [Open Questions](#22-open-questions)

---

## 1. Document Overview

### 1.1 Purpose
This UI/UX Design Brief translates EXTROLY's approved product strategy ([PRD.md](../product/PRD.md)), technical architecture ([TRD.md](../technical/TRD.md)), user journeys and **47 canonical MVP screens** ([APP_FLOW.md](../product/APP_FLOW.md)), and **315 Stitch HTML reference prototypes** ([extroly_design_system.md](stitch_application_ui_redesign/extroly_design_system.md)) into concrete, implementation-ready React Native visual specifications.

It resolves token discrepancies found between summary references and raw Stitch files, establishes strict layout, accessibility, card density, Map UX, and component rules, and specifies every attribute needed for engineering without reinventing the design language or violating MVP scope boundaries.

### 1.2 Baseline Documentation Audit
- **`PRD.md` (`docs/product/PRD.md`):** Verified source of truth for MVP vs Phase 2/3 boundaries, 5-tab `Home | Explore | Create | Inbox | Profile` navigation, DPDP Act 2023 compliance (`18+`, no Aadhaar/PAN), anti-dating positioning, and Pune safety guardrails.
- **`TRD.md` (`docs/technical/TRD.md`):** Verified technical constraints—Expo Development Builds for `@rnmapbox/maps`, `Sora` / `Instrument Sans` / `Space Mono` via `expo-font`, strict UI/server state boundaries, Cloudflare R2 media uploads (`1024×1024` avatar / `1600×900` cover), and native iOS/Android safe-area & keyboard behavior.
- **`APP_FLOW.md` (`docs/product/APP_FLOW.md`):** Verified **47 canonical MVP screens** (`11` Auth/Onboarding + `5` Home/Explore/Map + `9` Activities/Creation + `5` People/Messaging + `4` Communities/Notifications + `13` Profile/Settings/Safety) plus **8 reusable overlays**, `10` flow diagrams, and `13` transition tables.
- **`README.md` (Repository Root):** Absent in this greenfield workspace (`c:\Users\onkar\extroly\README.md` does not exist yet); `docs/design/README.md` provides the full catalog of `315` Stitch screens.

---

## 2. Product and Brand Identity

| Dimension | Specification |
| :--- | :--- |
| **Product Name** | **EXTROLY** (rendered in bold uppercase `EXTROLY` inside brand badges; sentence-case `"Extroly"` in body prose) |
| **Tagline** | **Create your own circle.** *(Secondary splash/welcome sub-hook: "Good plans start close by.")* |
| **Category** | Social activity discovery, real-world plans, and local friendship platform |
| **Target Audience** | Gen Z (`18–22` college students), Young Professionals & City Relocators (`22–30`), and Local Hobbyists (`18–35`) |
| **Initial Market** | Pune, India (Koregaon Park, Baner, Kothrud, Deccan Gymkhana, FC Road, Viman Nagar, Aundh, Wakad, Kharadi, Pashan) |
| **Brand Personality** | Friendly, Energetic, Welcoming, Modern, Social, Confident, Inclusive, Trustworthy |
| **Anti-Dating Positioning** | Zero swipe card stacks, zero "match percentage" gauges, zero flirting prompts, zero gender-preference person filters, zero unrequested cold-DM composers. Visual cues communicate **places, schedules, shared hobbies, and group energy** rather than 1:1 romantic inspection. |
| **Voice & Copy Rules** | Warm, local Pune friend tone in sentence case (`Join plan`, `Free today`, `Good plans start close by`, `Vaishali Café, FC Road`). Prefer **Plan** / **Activity**, **Community**, **Host**, **Spots (`6/10`)**. Time displays as 12-hour `h:mm AM/PM` (`6:30 AM`, `7:30 PM`); short dates as `Sat, 28 Nov`. |

---

## 3. Design Principles

1. **Activity First, Identity Second:** Every discovery layout highlights *what, when, where (neighborhood + public venue), cost (`Free` or estimated venue split), and how many spots remain* above participant photos. People appear as context inside plans, never as a swipe deck.
2. **Tonal Crispness Over Heavy Chrome:** Surface hierarchy uses crisp Ice Blue canvases (`#F6FAFE`) paired with pure white containers (`#FFFFFF`), soft sky cards (`#F0F4F8`), and delicate `1px` structural hairlines (`#C4C5D7`) rather than muddy drop shadows or blurred frosted glass.
3. **Calm Transparency for Offline Safety:** Verification status, spot caps (`6/10 going`), public-venue badges, and masked pre-join meetup gates communicate safety neutrally using secondary Ocean Teal (`#00677F`) and clean typography—avoiding alarmist red clutter except for destructive or emergency actions.
4. **Progressive Information Density:** Cards show at most 4 crisp data points (`Title`, `Neighborhood + Time`, `Host + Cost`, `Spots`). Exact street gates, full attendee bios, and full participant lists wait inside Detail sheets or post-join unlock states.
5. **Consistency Across Pune Journeys:** Identical actions keep identical labels, pill shapes, icon choices, and motion curves whether opened from Home, Explore, Map, Notifications, or Profile.

---

## 4. Stitch Reference Inventory

A complete forensic inspection of the untouched source archive (`stitch_application_ui_redesign (1).zip`, `632` entries) and extracted reference directory (`docs/design/stitch_application_ui_redesign/`) establishes the exact starting assets:

| Artifact Category | Observed Inventory in Archive | Audit Notes for Implementation |
| :--- | :--- | :--- |
| **Design System Spec** | `1` file: `extroly_design_system.md` (`252` lines) | Defines light + dark semantic palette, `Sora`/`Instrument Sans`/`Space Mono` scale, `4px/8px` spacing, `sm–full` radii, motion timings, and voice guidelines. |
| **HTML Screen Prototypes** | `315` `code.html` files organized in [Design Index](README.md) across `16` thematic groups | `~105` MVP consumer prototypes, `~45` Phase 2 prototypes, `~36` Phase 3 paid/hosting prototypes, `24` Ops/Admin prototypes, plus redundant/state variations. |
| **Embedded Component Markup** | `data-component-id` tags across HTML (`button-icon`: 10, `card-interactive`: 7, `searchbar-standard`: 6, `button-primary`: 5, `card-action`: 5, `avatar-initials`: 3, `chip-action`: 3) | **Note:** `extroly_design_system.md` cites `components/*.html` sticker sheet files, **but no `components/` folder exists inside the archive**; component specs in Section 11 extract and normalize directly from the embedded HTML implementations. |
| **Typography Assets** | Google Fonts links across all `315` HTMLs: `Sora` (`600, 700`), `Instrument Sans` (`400, 500, 600, 700`), `Space Mono` (`400, 700`) | Loaded externally via CDN in prototypes; mobile must bundle `.ttf`/`.otf` fonts locally via `expo-font` / `@expo-google-fonts/*`. |
| **Iconography Assets** | `Material Symbols Outlined` (`313/315` screens, weight `100..700`, `FILL 0..1`); `Material Icons` CSS helper (`227` screens); inline `<svg>` in `9` screens (`7` brand logo mark variants + `1` splash mark + `1` Phase 2 QR code) | Zero external `.svg`/`.png` icon files exist in the ZIP archive. |
| **Images & Illustrations** | Ephemeral `https://lh3.googleusercontent.com/aida/...` `<img src>` URLs referencing conceptual raster illustrations & avatars | Original HTML comments reveal conceptual local asset names (`illus_home_hero.jpg`, `illus_detail_park.jpg`, `illus_coffee_card.jpg`, `illus_badminton_card.jpg`), none of which exist in the ZIP archive; must be recreated as bundled WebP/SVG assets before shipping. |
| **Navigation Patterns** | Fixed bottom nav bars in tab screens, sticky translucent/solid top headers, `-mt-5`/`-mt-6` overlapping `rounded-t-2xl` sheets over illustrated headers, `bottom-0` sticky CTA bars | Contains Stitch inconsistencies audited in Section 19 (`Groups` vs `Messages` in Tab 4; `px-5` vs `px-4` padding drift). |

---

## 5. Visual Direction

### 5.1 Core Aesthetic — "Crisp Pune Social Atlas"
EXTROLY blends editorial warmth with high-clarity mobile utility:
- **Canvas & Sheet Choreography:** Key landing headers (`Home`, `Profile`, `Sign Up`, `Activity Detail`, `Communities`) feature a clean **illustrated or solid `#00677F` / `#1D4ED8` top header (`160–288dp`)** tucked behind an **overlapping white curved sheet (`borderTopLeftRadius: 28`, `borderTopRightRadius: 28`, negative overlap `20–24dp`)**. Scrollable body content sits cleanly on pure white (`#FFFFFF`) or pale Ice Blue (`#F6FAFE`) with list/form rows framed in tinted Sky Card fills (`#F0F4F8`).
- **Color Discipline:** Primary Cobalt (`#0037B0` / `#1D4ED8`) draws the eye exclusively to primary actions and active navigation states. Ocean Teal (`#00677F`) & Sky Cyan (`#8EE0FD`) communicate community context, progress indicators, and friendly metadata without competing against primary buttons. Tertiary Terracotta (`#7F2500` / `#A73400`) is reserved sparingly for urgent scarcity badges (`"1 spot left"`), warm food/culture accents, or caution notes.

### 5.2 Explicit Visual Anti-Patterns (Strictly Forbidden)
- **No generic AI startup dark/neon gradients or purple SaaS palettes:** Stick strictly to the solid verified Cobalt / Ocean Teal / Ice Blue surface tokens.
- **No frosted-glass / blur glassmorphism on tab bars, cards, or chips:** Per `extroly_design_system.md`, sticky headers and bottom nav use opaque `#FFFFFF` or `#F6FAFE` + `1px` `#C4C5D7` hairlines (`BlurView` only allowed softly behind modal backdrops if desired, never on cards).
- **No nested cards inside cards (>2 levels deep):** Maximum nesting is Page Canvas -> Section Card (`#F0F4F8`) -> White Metadata Pill/Thumb (`#FFFFFF`).
- **No chip confetti:** Cap tags/badges per Activity Card to **at most 2 pills** (e.g., Category + Cost or `"1 spot left"`).
- **No heavy drop shadows on lists:** Use subtle surface step contrast (`#FFFFFF` <-> `#F0F4F8`) and `1px` `#C4C5D7` hairlines instead of multi-layer box shadows.

---

## 6. Brand Usage

### 6.1 Brand Mark (Verified Existing SVG Asset — Do Not Redesign)
Stitch HTML files (`splash/code.html` and `home`, `welcome`, `explore`, `communities`, `profile`, `create_activity`, `activity_ready`) define two exact companion variants of the EXTROLY circle-person emblem on a `32×32` coordinate grid:

1. **Container App-Badge Mark** *(Headers, App Icon base, Welcome badge — seen in `home`, `welcome`, `communities`, `profile`)*:
   - Rounded square background: `32×32`, `rx=10`, fill `#0037B0` (`light-primary`).
   - Top head dot: circle at `(16, 9.5)`, radius `2.2`, fill `#FFFFFF`.
   - Arms / open-circle V-path: `M10 11.5 L16 16 L22 11.5`, stroke `#CAD3FF` (`on-primary-container`), `strokeWidth: 2.5`, round caps/joins.
   - Welcoming lower arc: `M10.5 22 C12.2 18.8 19.8 18.8 21.5 22`, stroke `#FFFFFF`, `strokeWidth: 2.5`, round caps.
2. **White-Tile Splash Mark** *(Inverted inside `80×80` white `16px`-radius tile on Splash — seen in `splash/code.html`)*:
   - Head dot at `(16, 9)`, `r=2.6`, fill `#00677F` (`secondary`).
   - V-path `M9 12 L16 17.5 L23 12`, stroke `#1D4ED8` (`primary-container`), `strokeWidth: 2.8`.
   - Arc `M9.5 23 C11.5 19.2 20.5 19.2 22.5 23`, stroke `#0037B0` (`primary`), `strokeWidth: 2.8`.

### 6.2 Context-Specific Brand Rules

| Surface | Brand Treatment | Geometry & Minimum Clear Space |
| :--- | :--- | :--- |
| **Splash (`SCR-AUTH-01`)** | Centered `80×80dp` white (`#FFFFFF`) container (`radius: 28dp`) inside subtle translucent pulse ring (`112×112dp`) on `#1D4ED8` (`primary-container`) canvas, housing `46×46dp` inverted SVG mark + uppercase `Sora` wordmark (`28px`, bold) + tagline `"Create your own circle."` | Maintain `>= 20dp` internal clear padding inside white tile; keep vertical gap `20dp` to wordmark. |
| **Welcome (`SCR-AUTH-02`)** | Left-aligned inline pill at top (`28×28dp` Cobalt Container Mark + `EXTROLY` wordmark in `Sora` / `label-lg`) leaving generous vertical headroom for value slides. | Top padding matches safe-area inset + `12dp`; horizontal page margin `16dp`. |
| **App Header (`Home`, `Communities`, `Profile`)** | Floating white pill (`paddingHorizontal: 10dp`, `paddingVertical: 6dp`, `radius: full`) over hero image containing `20×20dp` Cobalt Container Mark + `EXTROLY` in `Instrument Sans 600 / 14px` `#171C1F`. Never place bare text directly over un-scrimmed illustration. | Keep minimum `8dp` gap between Brand Pill and adjacent Pune Neighborhood selector pill. |
| **Profile (`SCR-PRO-01`)** | Header matches Home's Brand Pill (`left`) + Settings icon circle (`right`). Avatar center never overlaps the Brand Pill (`header height >= 160dp`). | `>= 24dp` vertical clearance from Brand Pill to overlapping white sheet edge. |
| **App Icon (iOS & Android Adaptive)** | Use full-bleed Cobalt `#0037B0` square background (`1024×1024px`) with centered pure-white (`#FFFFFF` + `#CAD3FF`) emblem scaled cleanly to fit within the **66% safe central circle** for Android adaptive circular/squircle masking. Do **not** add glossy bevels, gradients, or `"EXTROLY"` text inside the home-screen app icon. | Monochrome themed icon (Android 13+): single-path stencil version derived directly from the 3-stroke SVG paths. |

---

## 7. Design Tokens

### 7.1 Stitch Reference Token Verification & Corrections
Inspecting the prompt's preliminary table against `extroly_design_system.md` (lines 20–92) and all `315` Stitch `tailwind.config` blocks reveals **four concrete token naming discrepancies** that MUST be standardized before writing `src/shared/theme/tokens.ts`:

| Prompt Reference Row | Prompt Hex | Actual Token in `extroly_design_system.md` & 315 HTMLs | Resolution for Canonical Token System |
| :--- | :--- | :--- | :--- |
| `"Surface"` | `#FFFFFF` | In Stitch, `surface` is **`#F6FAFE`** (matching `background`), while **`#FFFFFF`** is **`surface-container-lowest`**! | Keep `surface = '#F6FAFE'` (canvas) and **`surfaceContainerLowest = '#FFFFFF'`** (alias `cardSurface` / `elevatedSurface` in RN comments so engineers never misuse `#F6FAFE` on sheets meant to be pure white). |
| `"Surface variant"` | `#EAEEF2` | In Stitch, **`#EAEEF2`** is **`surface-container`**, whereas **`surface-variant`** is **`#E0E1F4`** (soft indigo-lavender tint used on hover states & avatar initial fills)! | Fix `surfaceContainer = '#EAEEF2'` and `surfaceVariant = '#E0E1F4'`. Document both distinctly. |
| Semantic Success / Warning / Info | *(Unlisted in prompt)* | Stitch does not include Tailwind `green-*` or `amber-*` in its token block (`[]` in audit); Stitch uses `secondary` (`#00677F`) / `secondary-container` (`#8EE0FD`) for verified/positive states and `tertiary` (`#A73400` / `#FFC9B7`) for caution. | Preserve Stitch's `#00677F` + `#8EE0FD` as primary trust/verified tokens AND add accessible semantic **Status Extension Tokens** (`success`, `warning`) in `7.3` strictly for confirmation/warning feedback icons/banners so status is unmistakable. |
| Dark Mode Palette | *(Conditional on PRD)* | `extroly_design_system.md` defines full `dark.*` tokens, and `docs/design/README.md` places the `Appearance` theme switcher in **Phase 2**. Zero Stitch screens use `dark:` utilities today. | **MVP launches in Light Mode exclusively**; export dark tokens into `theme/darkTokens.ts` as non-active Phase 2 infrastructure so components accept `useTheme()` cleanly later. |

### 7.2 Complete Canonical Color Tokens (`Light` Authoritative MVP + `Dark` Phase 2 Ready)

| Semantic Token Name | Light Hex (MVP) | Dark Hex (Phase 2) | Strict Architectural Usage |
| :--- | :--- | :--- | :--- |
| **`primary`** | `#0037B0` | `#B7C4FF` | Active text links, primary icons, focused input rings, brand mark, deep active pins, high-emphasis outlines |
| **`onPrimary`** | `#FFFFFF` | `#002682` | Text/icons rendered on `primary` |
| **`primaryContainer`** | `#1D4ED8` | `#1D4ED8` | Primary solid pill button fills (`Join plan`, `Continue`), active tab bar icon/create FAB, active filter chips, outgoing chat bubbles |
| **`onPrimaryContainer`** | `#CAD3FF` | `#CAD3FF` | Subtle accents/chevrons inside `primaryContainer` (with white `#FFFFFF` primary text; `#CAD3FF` passes AA `4.55:1` on `#1D4ED8`) |
| **`secondary`** | `#00677F` | `#80D2EE` | Community accents, Meet Safely trust icons, completion progress fill, distance pin accent, secondary interactive labels |
| **`onSecondary`** | `#FFFFFF` | `#003543` | Text/icons rendered on `secondary` |
| **`secondaryContainer`** | `#8EE0FD` | `#01728B` | Selected filter pill fill, pinned meetup bar in chat, Safety Centre hero card background, informational time badges |
| **`onSecondaryContainer`** | `#00647B` | `#C6EFFF` | Text/icons rendered inside `secondaryContainer` (`4.58:1` AA verified) |
| **`tertiary`** | `#7F2500` | `#FFB59C` | High-urgency text (`"1 spot left"`), editorial category warmth accent |
| **`onTertiary`** | `#FFFFFF` | `#5C1900` | Text/icons on `tertiary` |
| **`tertiaryContainer`** | `#A73400` | `#A73400` | Warm accent badge background (`"20% filled"` urgency dot, limited tag container) |
| **`onTertiaryContainer`** | `#FFC9B7` | `#FFC9B7` | Text/icons on `tertiaryContainer` |
| **`background`** | `#F6FAFE` | `#0F1417` | Root screen Ice Blue canvas beneath scroll containers |
| **`onBackground`** | `#171C1F` | `#DFE3E7` | Default text directly on `background` |
| **`surface`** | `#F6FAFE` | `#0F1417` | Default Ice Blue viewport surface (auth backdrops, grouped settings screens) |
| **`surfaceBright`** | `#F6FAFE` | `#353A3D` | Illuminated card highlights |
| **`surfaceDim`** | `#D6DADE` | `#0F1417` | Pressed/dimmed scrim layer |
| **`surfaceContainerLowest`** | `#FFFFFF` | `#0A0F12` | Pure white main sheets (`rounded-t-2xl`), sticky bottom nav bar, sticky CTA footer, top icon pills, modal sheets |
| **`surfaceContainerLow`** | `#F0F4F8` | `#171C1F` | Secondary Sky Card fills (activity list cards, schedule detail card, form inputs, secondary pill buttons, incoming chat bubbles) |
| **`surfaceContainer`** | `#EAEEF2` | `#1B2023` | Recessed dividers, progress bar track containers, inactive switch tracks |
| **`surfaceContainerHigh`** | `#E4E9ED` | `#262B2E` | Skeleton shimmer base tint, nested pill tracks |
| **`surfaceContainerHighest`** | `#DFE3E7` | `#313539` | Pressed surface feedback, chip hover/press states |
| **`surfaceVariant`** | `#E0E1F4` | `#434655` | Initials avatar background (`SR`), card pressed tint, soft interest highlight |
| **`onSurface`** | `#171C1F` | `#DFE3E7` | Primary headlines, titles, input values, active labels (`16.38:1`–`17.18:1` AAA) |
| **`onSurfaceVariant`** | `#434655` | `#C4C5D7` | Subtitles, timestamps, descriptions, inactive tab icons, placeholder labels (`8.46:1`–`8.92:1` AAA) |
| **`outline`** | `#747686` | `#8E90A0` | **Borders & non-text UI bounds ONLY** (`4.06:1–4.28:1`, active form border option, slider track). **NEVER use for readable body/caption text.** |
| **`outlineVariant`** | `#C4C5D7` | `#434655` | Subtle `1px` card hairlines, `1px` header/tab-bar dividers, inactive radio circles |
| **`inverseSurface`** | `#2C3134` | `#DFE3E7` | `"6/10 going"` pill overlay, toast notifications, image hero scrim (`70%` opacity `#2C3134B3`) |
| **`inverseOnSurface`** | `#EDF1F5` | `#2C3134` | Text inside toast banners & inverse pills (`11.59:1` AAA) |
| **`inversePrimary`** | `#B7C4FF` | `#2151DA` | Action links inside dark toast/banner components (`"Undo"`, `"Retry"`) |
| **`error`** | `#BA1A1A` | `#FFB4AB` | Validation error border & text, destructive button (`Leave`, `Delete`, `Cancel plan`), emergency dial badge, failed chat indicator |
| **`onError`** | `#FFFFFF` | `#690005` | Text/icons inside solid `error` containers |
| **`errorContainer`** | `#FFDAD6` | `#93000A` | Inline error banners, offline critical alerts, Safety Emergency card background |
| **`onErrorContainer`** | `#93000A` | `#FFDAD6` | Text/icons on `errorContainer` (`7.24:1` AAA) |

### 7.3 Extended Semantic, Overlay & Disabled Tokens (MVP Necessary Additions)

| Category | Token Name | Value (Light) | Usage & Accessibility Rationale |
| :--- | :--- | :--- | :--- |
| **Semantic Success** | `success` / `onSuccess` | `#146C2E` / `#FFFFFF` | Checkmarks (`Join success`, `Account created`, `Attended`), verified banner confirmation (`6.46:1` AA on white; always paired with `check_circle` icon) |
| **Semantic Success Container** | `successContainer` / `onSuccessContainer` | `#DCFCE7` / `#0F5323` | `"You're going!"` banner fill & positive verification toast background (`8.7:1` AAA) |
| **Semantic Warning** | `warning` / `onWarning` | `#9A5000` / `#FFFFFF` | Residential keyword warning (`Create Step 2`), `<4h` late-cancel policy warning (`5.75:1` AA) |
| **Semantic Warning Container** | `warningContainer` / `onWarningContainer` | `#FEF3C7` / `#78350F` | Offline status banner, public-venue warning box, late-cancel alert card |
| **Disabled State** | `disabledContainer` | `#E4E9ED` (`surfaceContainerHigh`) | Disabled button background & non-interactive chip container (opacity-free crisp fill) |
| **Disabled Text / Border** | `onDisabled` / `disabledOutline` | `#747686` (`outline`) / `#C4C5D7` | Disabled CTA labels (`Activity Full`, incomplete onboarding `Continue`) and input borders |
| **Overlays & Scrims** | `scrimModal` | `rgba(44, 49, 52, 0.58)` | Modal dialogs, `FilterBottomSheet` / `ConfirmDialog` dimmed backdrop (matches HTML `bg-light-inverse-surface/60`) |
| **Overlays & Scrims** | `scrimHero` | `rgba(44, 49, 52, 0.68)` | Dark overlay tint across illustrated headers ensuring white hero `headline-lg` contrast (`>= 7:1`) |
| **Map Cluster / Pin Tokens** | `pinActiveBg` / `pinInactiveBg` | `#1D4ED8` / `#FFFFFF` | Active selected pin uses Cobalt `#1D4ED8` + white text; unselected uses white pill + `outlineVariant` border (`map_activity_preview` uses `#0037B0`) |

---

## 8. Typography

### 8.1 Font Families, Licensing & Verification
All three families verified present across all `315` Stitch prototypes are hosted on Google Fonts under the **SIL Open Font License (OFL v1.1)**, permitting unlimited free bundling inside commercial iOS/Android binaries via `@expo-google-fonts/*` + `expo-font` (or local `.ttf` assets in `assets/fonts/`):

1. **`Sora`** *(Geometric Display & Headlines — `SemiBold 600`, `Bold 700`)*: High x-height, approachable geometric curves giving energy to titles and empty-state greetings without sterile tech-bro rigidity.
2. **`Instrument Sans`** *(Body, Cards, Forms, UI Labels — `Regular 400`, `Medium 500`, `SemiBold 600`, `Bold 700`)*: Crisp open counters tuned for dense mobile schedules, multi-line bios, and small chip labels.
3. **`Space Mono`** *(Monospace Numeric & Time Data — `Regular 400`, `Bold 700`)*: Distinct tabular character width prevents jitter on live timers (`00:59`), distance readouts (`1.4 km`), cost tags (`₹220`), timestamps (`6:30 AM – 7:45 AM`), and spot ratios (`6/10`). *(Fallback note: if a specific Unicode `₹` glyph metrics glitch occurs in `Space Mono` on older Android WebView/Skia, test fallback to `Instrument Sans` strictly for `₹` symbol via font-feature `tabular-nums`, keeping digits in `Space Mono`.)*

### 8.2 Complete Typographic Scale

| Design Token | Font Family | Weight | Size | Line Height | Letter Spacing | Exact Screen & Component Usage |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **`display-lg`** | `Sora` | `700` (Bold) | `36px` | `42px` | `-0.75px` | Extra-large milestone overlays / tablet hero only (`>= 600dp` width) |
| **`display-lg-mobile`** | `Sora` | `700` (Bold) | `28px` | `34px` | `-0.5px` | Splash wordmark (`EXTROLY`), Welcome slide headline, Onboarding completion title |
| **`headline-lg`** | `Sora` | `700` (Bold) | `24px` | `30px` | `-0.4px` | Activity Detail title (`SCR-ACT-01`), Home hero headline, Auth sheet headers |
| **`headline-md`** | `Sora` | `700` (Bold) | `20px` | `26px` | `-0.3px` | Profile name, Empty-state heading, Bottom-sheet titles (`Filters`, `Sort`), Onboarding step headings |
| **`headline-sm`** | `Sora` | `600` (SemiBold) | `17px` | `22px` | `-0.2px` | Top bar page titles (`Explore`, `Inbox`), Home feed section headings (`Plans Near You`), Create wizard step titles |
| **`title-md`** | `Instrument Sans` | `600` (SemiBold) | `16px` | `22px` | `0px` | Activity card title, Community card title, Chat room header name, `Safety Centre` header |
| **`title-sm`** | `Instrument Sans` | `600` (SemiBold) | `14px` | `20px` | `0px` | Form group subheadings, schedule row primary text, host name, list row titles, filter section titles |
| **`body-md`** | `Instrument Sans` | `400` (Regular) | `14px` | `20px` | `0px` | Primary prose, chat bubbles, bio paragraphs, input field values, Safety guide body copy |
| **`body-sm`** | `Instrument Sans` | `400` (Regular) | `13px` | `18px` | `0px` | Activity card secondary line (`Baner · Today 5:00 PM`), activity descriptions, helper descriptions, chat snippets |
| **`label-lg`** | `Instrument Sans` | `600` (SemiBold) | `14px` | `18px` | `0.1px` | Primary CTA buttons (`Join plan · Free`, `Create account`), `EXTROLY` header badge text, primary pills |
| **`label-md`** | `Instrument Sans` | `600` (SemiBold) | `12px` | `16px` | `0.2px` | Form labels, filter chips, `"See all"`, secondary badge pills, map pin text, status tags |
| **`label-sm`** | `Instrument Sans` | `500` (Medium) | `11px` | `14px` | `0.3px` | Bottom nav labels, small card host/cost sub-label, unread badge numbers (`2`), subtle timestamps |
| **`mono-sm`** | `Space Mono` | `400` (Regular) | `12px` | `16px` | `0px` | Spot rings (`6/10`), distances (`1.4 km`), tabular time ranges (`6:30 AM – 7:45 AM`), OTP resend timers (`00:45`), chat inbox timestamps |

**Strict Typography Rules:**
- **Zero ad-hoc font sizes** (`15px`, `19px`, `10px`) anywhere in screens—every text element maps cleanly to one of the 13 tokens above.
- Force `includeFontPadding: false` on Android `Text` components so `Sora` and `Instrument Sans` align symmetrically inside pill buttons and `36–48dp` badges.
- Always apply `fontVariant: ['tabular-nums']` wherever spot counters, OTP countdowns, or prices render dynamically.

---

## 9. Spacing and Layout

### 9.1 Spacing Scale (`4dp` Grid)

| Token Name | Value | Application |
| :--- | :---: | :--- |
| **`gutter-xs`** | `4dp` | Hairline stack gap (title-to-subtitle gap `2–4dp`, icon-to-small-label gap) |
| **`gutter-sm`** | `8dp` | Inline chip gaps, icon-to-label inside buttons, badge spacing, vertical form helper gaps |
| **`gutter-md`** | `12dp` | Gaps between sibling cards in lists (`ActivityCard` vertical list), form field rows, avatar-to-text gap inside cards |
| **`gutter-lg`** (`page-margin`) | `16dp` | **Canonical left/right mobile screen margin** across EVERY screen, card internal padding (`14–16dp`), vertical sheet spacing |
| **`gutter-xl`** | `24dp` | Vertical gaps between distinct major page sections (`Search -> Categories -> Plans -> Communities`) |
| **`section`** | `32dp` | Major vertical breathing room on Auth/Welcome/Empty views |

> **Audit Correction:** Four Stitch screens (`activity_chat`, `sign_up`, `filter_bottom_sheet`) drift to `px-5` (`20px`) horizontal padding while `home`, `explore`, `messages`, `activity_detail`, `safety_centre` use `px-4` (`16px`). Standardize **all primary screens** on **`16dp` horizontal page margin (`page-margin`)**, reserving `20dp` strictly inside spacious Bottom Sheet headers (`FilterBottomSheet`, `SortBottomSheet`)!

### 9.2 Layout Grids, Bottom Clearance & Safe Areas
- **Single-Column Baseline Grid:** Designed around **`390 × 844` pt** canvas (with fluid width scaling `100%` minus `16dp × 2 = 32dp` horizontal margins, giving **`358dp` inner content column**). Max readable width on tablets clamps gently at `480–540dp` centered.
- **Category Strip Grid:** `4`-column symmetric grid (`gap: 8dp`, circle `56×56dp`) on Home & Communities; horizontally scrollable chip strip (`-mx-4 px-4`) when >4 filters appear.
- **Bottom Navigation Bar Clearance:** Bottom tab bar height is **`64dp` + `insets.bottom`** (`~80–98dp` total depending on iOS Home Indicator / Android gesture bar). Every scrollable tab screen applies **`paddingBottom: 96dp`** so final items never clip behind Tab 3's elevated `+` button (`-mt-4`, protruding `16dp` above top hairline).
- **Sticky CTA Footer Clearance (`Activity Detail`, `Create Step`, `Safety Guides`):** When bottom tabs are hidden, fixed CTA footer height is `72dp` + `insets.bottom`; main `ScrollView` applies `paddingBottom: 100dp`.
- **Keyboard Avoidance:** Wrap all Auth, Onboarding, Create Activity, Report Details, and Chat screens in platform-aware keyboard handling (`KeyboardAvoidingView` on iOS + `adjustResize` / `react-native-keyboard-controller` on Android) maintaining `16dp` clearance between focused input/composer and keyboard top.

---

## 10. Shape and Elevation

### 10.1 Shape & Corner-Radius Hierarchy

| Token | Value | Strictly Scoped Components |
| :--- | :---: | :--- |
| **`radius-sm`** | `8dp` | Small square icons/badge thumbnails (`28–40dp`), chat tail sharp corner (`4–8dp` on outgoing/incoming side), inline validation banners, checkbox squares |
| **`radius-default`** | `12dp` | Secondary list tiles, snackbars, dropdown menu popovers, compact square feature icon tiles (`40×40dp` in Safety Centre) |
| **`radius-md`** | `14dp` | **`64×64dp` Activity Card thumbnail image**, inner square thumbnails inside cards (nesting formula: outer `20dp` minus `12–14dp` padding steps down cleanly to `14dp`) |
| **`radius-lg`** | `16dp` | Form text fields (`16–20dp`, standardize **`14–16dp`** on text inputs & textareas so fields read clearly distinct from rounded pill search/buttons), hero brand tile on Splash |
| **`radius-xl`** | `20dp` | **Standard Cards (`ActivityCard`, `CommunityCard`, `ScheduleDetailCard`, `ThreadRow`, `StatTile`, `EmptyState` card)** — Stitch `rounded-xl` (`20px`)! *(Note: Stitch lists both `lg: 16px` and `xl: 20px`; enforce `20dp` on all content cards)* |
| **`radius-2xl`** | `28dp` | Overlapping sheet top corners (`-mt-5`/`-mt-6` main content sheets on Home/Detail/Profile/Auth), Bottom Sheets (`FilterBottomSheet`, `MapPreviewCard`), centered Dialogs (`ConfirmDialog`) |
| **`radius-full`** | `9999dp` (Pill) | All Buttons (Primary, Secondary, Destructive), Search Bars, Filter/Category/Status Chips, Avatars, Spot Counter Rings, Icon Circles, Activity Map Pins |

### 10.2 Restrained Elevation System (No Heavy Drop Shadows)
EXTROLY relies primarily on **Tonal Layering + `1px` `outlineVariant` (`#C4C5D7`) borders** across scrollable feeds, limiting shadows strictly to floating elements above a map or content viewport:

| Elevation Level | Visual Treatment (Android / iOS) | Where Applied |
| :--- | :--- | :--- |
| **Level 0 — Flat / Tonal Card** | Background `#FFFFFF` or `#F0F4F8` + `borderWidth: 1`, `borderColor: '#C4C5D7'` (`elevation: 0`, no shadow) | Activity Cards, Community Cards, Schedule Cards, Settings Groups, Form Inputs |
| **Level 1 — Docked Bar / Divider** | Solid `#FFFFFF` fill + top/bottom `1px` hairline (`#C4C5D7`), zero heavy shadow | Sticky Headers, Bottom Navigation Bar, Sticky CTA Footers |
| **Level 2 — Floating Map UI / Preview Sheet** | Background `#FFFFFF`, `1px` border `#C4C5D7`, subtle shadow (`shadowColor: '#171C1F'`, `opacity: 0.08`, `radius: 10`, `offset: (0, 4)`, Android `elevation: 3`) | Map Pins, Floating Map Search/Filter Pills, `MapPreviewCard`, Floating Center-Me icon button, `ToastBanner` |
| **Level 3 — Modal & Bottom Sheet** | Background `#FFFFFF`, top `1px` border `#C4C5D7`, `scrimModal` (`rgba(44,49,52,0.58)`) behind sheet (`elevation: 8`) | `FilterBottomSheet`, `SortBottomSheet`, `ConfirmDialog`, `SafetyChecklistSheet` |

---

## 11. Reusable Components

All reusable components live in `src/shared/components/` (never re-styled per screen). Below are exact implementation contracts synthesized from Stitch `data-component-id` implementations and normalized for React Native accessibility.

### 11.1 Navigation Components

| Component | Purpose & Variants | Exact Dimensions & Padding | Typography & Colors | States & Interaction Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **`BottomTabBar`** | Canonical 5-tab authenticated bar: `Home \| Explore \| Create \| Inbox \| Profile`. | Height `64dp` + `insets.bottom`; 5 equal `grid-cols-5` columns; solid `#FFFFFF`, top `1px` `#C4C5D7`. Central **Create `+` FAB**: `48×48dp` circle, `-16dp` upward protrusion (`-mt-4`), `4dp` white halo border (`#FFFFFF`). | Icons: `22dp` (`24dp` `+` inside FAB); Label: `label-sm` (`11px`). Active: icon `FILL=1`, text `#1D4ED8`; Inactive: icon `FILL=0`, text `#434655`. Inbox shows `#BA1A1A` or `#1D4ED8` unread count pill (`<= 99+`). | Tapping `Create` intercepts tab switch -> launches Create modal stack (`SCR-CRT-01`). Re-tapping active tab scrolls ScrollView/FlatList to top cleanly. Automatically **hidden** on all pushed detail/wizard/chat screens. |
| **`TopAppHeader`** | Variants: (1) `IllustratedHero` (Home, Communities, Profile, Activity Detail), (2) `StickyBar` (Explore, Inbox, Notifications, Safety, Settings), (3) `WizardStepBar` (Onboarding, Create Steps 1–3). | `StickyBar`: min-height `56dp` + `insets.top`, padding `12dp` × `16dp`, `#FFFFFF` + `1px` bottom `#C4C5D7`. Back button: `36×36dp` circle (min **`44×44` hitSlop**). `WizardStepBar`: adds `4dp` Cobalt progress bar (`step / totalSteps`). | Title: `headline-sm` (`17px` Home tabs) or `title-md` (`16px` child/chat). Brand pill on Home/Profile: `EXTROLY` in `label-lg`. | Back icon pops React Navigation stack (with `"Discard draft?"` alert on dirty Create/Report forms). Right slot holds max `2` icon buttons (`8dp` gap). |
| **`SegmentedTabPills`** | Filter/section switchers (`Inbox: All / Plan Groups / Direct`; `My Activities: Upcoming / Created / Past`; `List \| Map`). | Height `38–40dp` pills (`gap: 8dp`) or segmented container (`padding: 4dp`, `#FFFFFF`, border `1px` `#C4C5D7`). Individual tap area **`>= 44dp` height via hitSlop**. | `label-md` (`12px` SemiBold). Selected: `#1D4ED8` fill / `#FFFFFF` text; Unselected: `#F0F4F8` fill + `#C4C5D7` border / `#171C1F` text. | Switching tabs switches local list filter or swaps Explore View mode smoothly (`100ms` state transition) preserving search query. |

### 11.2 Button System

| Variant | Purpose | Dimensions & Padding | Typography & Colors | States (Default / Pressed / Loading / Disabled) |
| :--- | :--- | :--- | :--- | :--- |
| **`PrimaryButton`** | Main screen commitment (`Create account`, `Publish plan`, `Verify`, `Save`). Variant `LeadingIconAnchor`: seen in `activity_detail` (`Join plan · Free` with `40×40dp` white circle icon left + centered label). | Min height `48dp` (`52dp` hero footer CTA); `radius-full`; horizontal padding `24dp`; full-width (`100%`) in footers or intrinsic inside cards (`>= 44dp` touch height). | `label-lg` (`14px` `Instrument Sans` `600`). Default fill `#1D4ED8`, text `#FFFFFF`. *(Hero detail `Primary` allows `#0037B0` or `#1D4ED8`.)* | **Pressed:** `#0037B0` + `scale(0.98)` (`100ms`). **Loading:** Label replaced/accompanied by `18dp` `#FFFFFF` spinner, interactions locked. **Disabled:** Fill `#E4E9ED`, text `#747686`, no opacity hack. |
| **`SecondaryButton`** | Alternate/supporting commitment (`Edit profile`, `Add directions`, `See similar`). | Min height `44–48dp`; `radius-full`; padding `10dp 20dp`; `1px` border `#C4C5D7`. | `label-lg` (`14px`). Fill `#F0F4F8`, text `#0037B0` (links/actions) or `#171C1F` (neutral directions). | **Pressed:** Fill `#E0E1F4` (`surfaceVariant`). **Disabled:** `#E4E9ED`, `#747686` text. |
| **`TertiaryButton` / TextLink** | Inline low-emphasis actions (`See all`, `Forgot password?`, `Reset all`, `Skip`). | Min touch height `44dp` (visual compact, enforced via vertical `hitSlop`), `paddingHorizontal: 8dp`, zero fill/border. | `label-md` (`12px`) or `label-lg` (`14px`), color `#0037B0` (or `#00677F` secondary links). | **Pressed:** Soft pill highlight `#E0E1F4` at `50%` or text darken + underline. |
| **`DestructiveButton`** | High-consequence actions (`Cancel Activity`, `Leave Plan`, `Delete Account`, `Block User`). | Min height `48dp`; `radius-full`; padding `12dp 24dp`. Two styles: **Solid** (`Confirm Delete`) & **Outline** (`Leave plan` inside modals). | `label-lg`. **Solid:** `#BA1A1A` bg, `#FFFFFF` text. **Outline:** `#FFDAD6` (`errorContainer`) or `#FFFFFF` bg, `1px` `#BA1A1A` border, `#BA1A1A` text. | Always triggers `ConfirmDialog` before destructive mutation; **Loading** locks UI cleanly. |
| **`IconButton`** | Back arrow, Share, Bookmark, Overflow `...`, Settings, Chat Send, Map Recenter. | Visual diameter **`36×36dp`** (headers/cards) or **`40×40dp`** (map floating); **mandatory `hitSlop: 6dp` (`>= 48×48dp` interactive hit box)**. Circle `radius-full`. | Surface `#FFFFFF` (over hero/maps) or `#F0F4F8` (on white header), `1px` `#C4C5D7` border, icon `18–20dp` `#171C1F` (active bookmark/like uses `#BA1A1A` or `#0037B0`). | **Pressed:** `#E0E1F4` fill + `scale(0.95)`. **Busy/Disabled:** Muted icon `#747686`. |

### 11.3 Input Controls

| Component | Purpose & Rules | Dimensions & Padding | Typography & Colors | States & Interaction |
| :--- | :--- | :--- | :--- | :--- |
| **`TextInputField`** | Auth, bio, activity title, meetup instructions, password (with eye toggle). | Min height `48dp` (`multiline` `>= 104dp`); `radius: 14–16dp` (`rounded-xl`/`rounded-lg`); padding `12dp 16dp`; label sits `6dp` above box; char counter bottom-right in `mono-sm`. | Label: `label-md` `#171C1F`. Value: `body-md` `#171C1F`. Placeholder: `#434655`. Bg `#F0F4F8`, border `1px` `#747686` (or `#C4C5D7` inactive transitioning cleanly to `2px` `#0037B0` on focus). | **Focus:** Bg shifts to `#FFFFFF`, border `2px` `#0037B0`. **Error:** Border `#BA1A1A`, icon + `label-sm` `#BA1A1A` helper message directly below. **Warning (Public Venue):** Border `#9A5000` + `#FEF3C7` warning strip below. |
| **`SearchBar`** | Home shortcut & Explore / Inbox / Communities / Map live search. | Height `46–48dp`; `radius-full`; left inset padding `16dp`, right button padding `4–6dp`; embedded `36×36dp` Cobalt circular submit button OR clear (`×`) icon when text > 0. | Input `body-md` `#171C1F`; placeholder `#434655`; bg `#F0F4F8`, `1px` border `#C4C5D7`. | Tapping Home SearchBar navigates/focuses Explore Search cleanly (`300ms` debounce in Explore). Includes `accessibilityRole="search"`. |
| **`PickerField` (Select / Date / Time / Location)** | Neighborhood selector, DOB (age `18+` gate), Activity Date (`<= 60d`), Start/End Time, Public Venue Pin. | Height `48dp`; `radius: 14–16dp`; `12dp 16dp` padding; right-aligned icon (`expand_more`, `calendar_today`, `schedule`, `location_on`) in `20dp` `#434655`. | Value: `body-md` `#171C1F` (or `mono-sm` for selected Time); bg `#F0F4F8`, `1px` `#C4C5D7`. | Tapping opens native OS Date/Time Picker (iOS inline/spinner sheet, Android Material picker) or custom Bottom Sheet / Map Pin screen (`SCR-CRT-02`). Never accepts hand-typed malformed dates. |

### 11.4 Content Display Components

| Component | Purpose & Layout Rule | Key Dimensions & Styling | Typography & Accessibility |
| :--- | :--- | :--- | :--- |
| **`ActivityCard`** *(Full taxonomy in Section 13)* | `card-interactive` & `card-action` horizontal/compact cards. Max 4 data groups. | `radius: 20dp`; `padding: 12–16dp`; bg `#F0F4F8` (on white Home/Explore sheets) or `#FFFFFF` (on `#F6FAFE` background), `1px` `#C4C5D7`. Thumbnail: `64×64dp`, `radius: 14dp`. Right **Spot Ring**: `44×44dp` circle (`borderWidth: 2`, `#1D4ED8` or `#00677F`). | Title: `title-md`; Area/Time: `body-sm`; Host + Cost: `label-sm` `#0037B0`; Spots (`6/10`): `mono-sm`. Single combined `accessibilityLabel` reading title, time, venue area, cost, and open spots. |
| **`Avatar` & `AvatarStack`** | User portraits across profiles, participant lists, chat headers, and card previews. | Sizes: `28dp` (`Chat bubble / Map preview`), `36–44dp` (`Card / Header`), `48dp` (`Thread row`), `80dp` (`Profile hub`, with `28dp` edit badge). Initials fallback: `#E0E1F4` bg + `#0037B0`/`#434655` text. `AvatarStack`: `-8dp` overlap, `2dp` white ring (`#FFFFFF`), final `+N` Cobalt pill. | Zero raw stock faces hardcoded; uses user R2 portrait or crisp initials from Display Name. Always carry `accessibilityLabel="<Name>'s avatar"`. |
| **`FilterChip` & `PillBadge`** | Category chips, vibe tags, status pills (`Pending`, `Host`, `Free`, `Offline`). | Chips: `height >= 36dp` visual (**`44dp` via hitSlop**), padding `8dp 14dp`, `radius-full`. Status badges: `padding: 4dp 10dp`. | Selected chip: `#1D4ED8` fill / `#FFFFFF` text (`8EE0FD` / `#00647B` alt inside Filter Sheet). Unselected: `#F0F4F8` fill + `1px` `#C4C5D7`. Never put `> 2` tags per feed row. |
| **`CommunityCard` & `PersonRow`** | Seed community cards (`card-action`) and participant/connection list rows. | `radius: 20dp`; `padding: 14dp`; bg `#F0F4F8`, `1px` `#C4C5D7`. Left icon circle/thumb `44–56dp`; center 2–3 text lines; right pill CTA (`Join` / `Connect` / `Message`). | Community name: `title-md`; Members + description: `body-sm`; Category/Area: `label-sm` `#0037B0`. |
| **`SectionHeader`** | Divides feed blocks (`Plans Near You`, `Communities List`). | Full column width, `flexDirection: 'row'`, bottom margin `12dp`. | Left: `headline-sm` (`17px` `Sora`). Right action: `See all ->` (`label-md` `#0037B0` + `15dp` arrow, `44dp` min touch target). |
| **`EmptyState`** | Helpful recovery surface inside zero-result or empty tabs. | Rounded `20dp` tinted card (`#F0F4F8`, `1px` `#C4C5D7`) or centered viewport block; `padding: 32–48dp 24dp`; `64×64dp` circular icon vessel (`#FFFFFF` + `30dp` icon) or bundled editorial SVG; headline + 2-line copy + primary `PillButton`. | Heading: `headline-md`; Message: `body-md` `#434655`; Primary recovery button (`Explore Pune plans`, `Create this plan`, `Clear filters`). |

### 11.5 Feedback & Overlay Components

| Component | Purpose | Dimensions, Radius & Surface | Behavior & Accessibility |
| :--- | :--- | :--- | :--- |
| **`BottomSheet`** | Filter sheet, Sort sheet, Safety Pre-Join Tips, Map Preview, Permissions Pre-Prompt. | Max height `85%` screen height; top corners `28dp` (`rounded-t-2xl`); solid `#FFFFFF`; top drag handle `40×4dp` `#C4C5D7`; `scrimModal` backdrop; internal padding `16–20dp` + `insets.bottom`. | Enters `220ms`, exits `150ms`. Backdrop tap or Android hardware Back dismisses cleanly. Traps accessibility focus while open. |
| **`ToastBanner` & `OfflineStatusBanner`** | Non-blocking feedback (`"Plan saved — Undo"`, `"Profile updated"`) & persistent connectivity banner (`"You're offline — showing cached Pune plans"`). | **Toast:** Floating pill `radius: 12–9999dp`, `#2C3134` (`inverseSurface`), `#EDF1F5` text, `#B7C4FF` action (`Undo`/`Retry`), sits `16dp` above Tab Bar/Footer (`min-height: 44dp`). **Offline:** Full-width top strip `height: 36dp`, `#FEF3C7` bg, `#78350F` text + `wifi_off` icon. | Toast auto-dismisses after `3.5s` (longer `5s` if actionable `Undo`); announces via `AccessibilityInfo.announceForAccessibility`. Offline bar stays pinned cleanly without covering back/header controls. |
| **`ConfirmDialog`** | Destructive or irreversible prompts (`Discard draft?`, `Leave plan?`, `Cancel activity?`, `Block user?`). | Width `min(340dp, 90%)`, `radius: 28dp`, `#FFFFFF` fill, `24dp` padding, over `scrimModal`. Title (`headline-md`), 2–3 line impact explanation (`body-md`), optional reason picker, stacked or 2-column pill buttons (`Cancel` Secondary + `Confirm` Primary/Destructive). | Never auto-dismisses on outside tap for destructive confirms. Primary destructive confirmation sits clearly distinct (`#BA1A1A`). |
| **`SkeletonLoader`** | Non-jarring shimmer placeholders preserving layout during fetch. | Matches exact card height/radius (`20dp` card shell, `#E4E9ED` & `#EAEEF2` subtle pulse/shimmer blocks). Respects reduced-motion (static tint). | `accessibilityLabel="Loading Pune activities"` announced once per list container, not per skeleton cell. |

---

## 12. Screen-by-Screen Design Specifications

Every screen from [APP_FLOW.md Section 18](../product/APP_FLOW.md#18-mvp-screen-inventory) (`47` canonical MVP screens) follows the exact **17 specification points** required by engineering and QA. Shared baseline defaults unless overridden below:
- **Canvas & Padding:** `390×844` grid, `16dp` horizontal margins (`page-margin`), `12–16dp` vertical sibling spacing.
- **Colors:** Light mode canvas `#F6FAFE` (`surface`), primary white sheet `#FFFFFF` (`surfaceContainerLowest`), secondary card `#F0F4F8` (`surfaceContainerLow`), borders `#C4C5D7`, primary text `#171C1F`, secondary text `#434655`.

### 12.1 Auth & Onboarding Screens (`SCR-AUTH-01..07`, `SCR-ONB-01..04`)

#### `SCR-AUTH-01` — Splash & Session Bootstrap
1. **Purpose:** Branded launch gate validating session token and cached Pune city state (`< 2s` target).
2. **Layout:** Full-bleed centered vertical flexbox (`background: #1D4ED8`); bottom indeterminate horizontal loader bar (`#FFFFFF`).
3. **Header:** Hidden (full-bleed status bar light icons).
4. **Main Content:** `80×80dp` white square (`radius: 28dp`) inside `112dp` translucent pulse ring containing `46dp` Splash SVG mark, `"EXTROLY"` (`display-lg-mobile`), and `"Create your own circle."` (`body-md` `#CAD3FF`).
5. **Primary Action:** Automatic background session verification routing to `SCR-HOME-01`, `SCR-ONB-01..03`, `SCR-AUTH-04`, or `SCR-AUTH-02`.
6. **Secondary Actions:** `Retry connection` button revealed only if bootstrap times out (`> 5s`).
7. **Components:** Splash Brand Tile SVG, horizontal loading bar, timeout fallback `SecondaryButton`.
8. **Typography:** `display-lg-mobile` (`Sora 700 28px`) wordmark + `body-md` tagline.
9. **Colors:** `#1D4ED8` fill, `#FFFFFF` brand tile & text, `#CAD3FF` pulse ring & subtext.
10. **Spacing:** `20dp` logo-to-wordmark gap, `24dp` horizontal safe padding, safe-area top/bottom clearance.
11. **Navigation:** Replaces splash history completely (`router.replace`) so Back never returns to splash.
12. **Loading:** Pulse ring animation (`2.2s` gentle loop, static under reduced motion) + bottom bar slide.
13. **Empty:** N/A.
14. **Error:** Non-blocking inline `"Having trouble connecting"` card + `Retry` button at bottom if offline/timeout.
15. **Disabled:** Disabled auto-retry during backoff.
16. **Accessibility:** Screen reader announces `"Extroly — Loading session"`; animations halt on `AccessibilityInfo.isReduceMotionEnabled`.
17. **Stitch Mapping:** `splash/code.html` (`1:1` direct parity).

#### `SCR-AUTH-02` — Welcome & Value Slides
1. **Purpose:** Communicate friendship-first, activity-led positioning (`Not a dating app`) before registration.
2. **Layout:** `#F6FAFE` top visual canvas (`55%` height) holding horizontal paging carousel + pagination dots -> overlapping bottom white sheet (`radius-t-2xl: 28dp`, `padding: 24dp 16dp`) housing CTAs.
3. **Header:** Brand badge pill top-left (`28dp` Cobalt mark + `EXTROLY`), `Skip` `TertiaryButton` top-right (`44dp` target).
4. **Main Content:** 3 swipeable slides *(1. Activity-First plans in Pune, 2. Meet People Around Hobbies, 3. Safe Public Venues)* with bundled vector scene artwork + `headline-lg` + `body-md`.
5. **Primary Action:** Full-width `PrimaryButton` (`"Get started"` -> `SCR-AUTH-03`).
6. **Secondary Actions:** Full-width `SecondaryButton` (`"I already have an account"` -> `SCR-AUTH-05`).
7. **Components:** Horizontal `FlatList` pager, pill indicator dots (`active: 20×6dp #1D4ED8`, `inactive: 6×6dp #C4C5D7`), `PrimaryButton`, `SecondaryButton`.
8. **Typography:** `headline-lg` slide title; `body-md` description; `label-lg` buttons.
9. **Colors:** `#F6FAFE` slide backdrop, `#FFFFFF` CTA footer sheet, `#1D4ED8` active dot & primary CTA.
10. **Spacing:** `16dp` slide padding, `12dp` gap between primary & secondary stacked buttons.
11. **Navigation:** First entry point after logout/unauthenticated splash; Back exits app on Android.
12. **Loading / Empty / Disabled:** Instant local static bundle (no network dependency).
13. **Error:** Fallback vector icon if slide SVG fails to decode.
14. **Accessibility:** Accessible carousel pagination controls (`"Slide 1 of 3"`), `accessibilityRole="adjustable"` or clear `Next` swipe labels.
15. **Stitch Mapping:** Consolidates `welcome`, `onboarding_explore_more`, `onboarding_find_your_people`, `onboarding_make_plans`, `onboarding_join_the_circle`.

#### `SCR-AUTH-03` — Sign Up
1. **Purpose:** Email + Password registration enforcing Pune launch context and `18+` DPDP DOB gate.
2. **Layout:** Teal/Cobalt illustrated hero banner (`160dp` height, scrimmed) -> overlapping white form sheet (`-mt-20dp`, `radius-t-2xl: 28dp`) inside `KeyboardAwareScrollView`.
3. **Header:** Back circle `IconButton` top-left (`SCR-AUTH-02`); hero displays `"Create account"` (`headline-lg` `#FFFFFF`) + `"Join Pune's local circles"`.
4. **Main Content:** Stacked form fields (`16dp` vertical gap): Full Name, Email Address *(strictly email—remove Stitch phone hint)*, Date of Birth `PickerField` *(with micro privacy note `"Used only to verify 18+ eligibility — never shown publicly"`)*, Home Pune Neighborhood `PickerField`, Password (`show/hide` toggle, min 8 chars guidance), and required Consent Checkbox (`Terms of Service`, `Privacy Policy`, `Community Guidelines`). **Remove Stitch Google OAuth button** in MVP (`[Phase 2]`).
5. **Primary Action:** `PrimaryButton` (`"Create account"`).
6. **Secondary Actions:** Inline links to view Terms/Privacy modal sheets + `"Already have an account? Sign in"` link (`SCR-AUTH-05`).
7. **Components:** `TopAppHeader (IllustratedHero)`, `TextInputField`, `PickerField`, Checkbox row (`48dp` target), `PrimaryButton`, `ToastBanner`.
8. **Typography:** Hero `headline-lg`; Field labels `label-md`; Helper/privacy copy `label-sm`; Input `body-md`.
9. **Colors:** `#00677F` hero + `#2C3134B3` scrim, `#FFFFFF` sheet, `#F0F4F8` field fills, `#BA1A1A` validation errors.
10. **Spacing:** `16dp` page margin (correct Stitch `px-5` drift), `16dp` between inputs, `24dp` before submit button.
11. **Navigation:** Age `< 18` -> resets to `SCR-AUTH-07`; Age `>= 18` valid -> pushes `SCR-AUTH-04`.
12. **Loading:** Button enters spinner `"Creating account..."`; inputs read-only during submit.
13. **Empty:** Empty fields show inline prompts upon blur/submit.
14. **Error:** Duplicate email -> inline error with `"Sign in instead?"` helper; preserves all non-password fields on network failure.
15. **Disabled:** Submit disabled until required fields populated and consent checked (`#E4E9ED` fill).
16. **Accessibility:** Linked `accessibilityHint` for password rule & DOB privacy note; error banner steals focus on submit failure.
17. **Stitch Mapping:** `sign_up/code.html` + `terms_privacy_consent` (adapted: email-only + DOB picker + consent checkbox; Google OAuth removed).

#### `SCR-AUTH-04` — Email OTP Verification
1. **Purpose:** Verify email ownership via 6-digit OTP (`10-min` TTL, `5` attempts max, `60s` resend cooldown).
2. **Layout:** Clean `#F6FAFE` top canvas with circular mail badge -> white sheet holding 6 segmented digit boxes and timer.
3. **Header:** Sticky white `TopAppHeader` with Back arrow (to edit email on `SCR-AUTH-03`).
4. **Main Content:** `48×48dp` circular `secondaryContainer` mail icon, `"Check your email"` (`headline-md`), masked email display (`s***@extroly.in`), `6`-cell monospace OTP box row (`48×54dp` each, `radius: 14dp`, active cell bordered `2px` `#0037B0`), `"Resend code in 00:48"` (`mono-sm`), remaining attempts badge if wrong.
5. **Primary Action:** `PrimaryButton` (`"Verify & continue"`, auto-triggers on 6th digit entry or tap).
6. **Secondary Actions:** `Resend OTP` `TertiaryButton` (enabled when timer reaches `00:00`), `Change email`.
7. **Components:** `TopAppHeader`, 6-box segmented OTP input (`oneTimeCode` autofill enabled), `PrimaryButton`, countdown text.
8. **Typography:** OTP digits `headline-md` `Space Mono 700` centered; countdown `mono-sm`.
9. **Colors:** Unfilled box `#F0F4F8` / `#C4C5D7`; active/filled `#FFFFFF` / `2px` `#0037B0`; error cell border `#BA1A1A`.
10. **Spacing:** `8dp` gap between 6 OTP cells across `358dp` row (`~52dp` cell width).
11. **Navigation:** Valid OTP -> `router.replace` to `SCR-ONB-01` (or `SCR-HOME-01` if returning incomplete login).
12. **Loading:** Button shows spinner `"Verifying..."`.
13. **Empty:** Button disabled until `6` digits entered.
14. **Error:** Wrong OTP clears digits, shakes horizontally (`100ms`), shows `"Incorrect code — 4 attempts remaining"` (`#BA1A1A`).
15. **Disabled:** Disabled button until 6 digits; `Resend OTP` disabled during `60s` countdown.
16. **Accessibility:** Single logical accessible field / clear cell announcements (`"Digit 1 of 6"`), supports OS paste of 6-digit string.
17. **Stitch Mapping:** `otp_verification/code.html` + `email_verification/code.html` (unified into 6-digit email OTP per TRD).

#### `SCR-AUTH-05` — Sign In
1. **Purpose:** Authenticate returning users and route into Onboarding or Home cleanly.
2. **Layout:** Matching Auth hero header (`160dp`) -> overlapping white sheet (`radius-t-2xl: 28dp`) with Email, Password, Forgot Password link, and optional yellow/red `"Session expired"` banner.
3. **Header:** Back arrow (`SCR-AUTH-02`); hero `"Welcome back"` (`headline-lg` `#FFFFFF`).
4. **Main Content:** Contextual top alert banner (`Session expired — please sign in again` or `Account suspended` link), Email `TextInputField`, Password `TextInputField` (show/hide toggle), `Forgot password?` right-aligned link. *(No Google button in MVP.)*
5. **Primary Action:** `PrimaryButton` (`"Sign in"`).
6. **Secondary Actions:** `Forgot password?` (`SCR-AUTH-06`), `"New to Extroly? Create account"` (`SCR-AUTH-03`).
7. **Components:** Inline alert banner, `TextInputField`, `PrimaryButton`, `TertiaryButton`.
8. **Typography:** `headline-lg` hero, `body-md` inputs, `label-md` links.
9. **Colors:** Neutral surface `#FFFFFF`; `errorContainer` (`#FFDAD6`) for invalid credentials or rate-limit `429` notice.
10. **Spacing:** `16dp` margins, `12dp` field gap, `8dp` between Password and Forgot link, `24dp` above CTA.
11. **Navigation:** Unverified email -> `SCR-AUTH-04`; incomplete onboarding -> `SCR-ONB-01..03`; complete -> `SCR-HOME-01`.
12. **Loading / Empty / Error / Disabled:** Preserves typed email on `401` (`"Incorrect email or password"`); disables during submit & shows lockout countdown on `429`.
13. **Accessibility:** `autoComplete="email"` & `"current-password"`; password reveal toggle labeled `"Show password"` / `"Hide password"`.
14. **Stitch Mapping:** `sign_in/code.html` + `session_expired/code.html`.

#### `SCR-AUTH-06` — Forgot & Reset Password
1. **Purpose:** Two-step email OTP password recovery with automatic prior-session revocation.
2. **Layout:** Sticky top bar -> `#FFFFFF` form canvas transitioning smoothly from Step A (enter email) to Step B (6-digit recovery OTP + New Password + Confirm Password) -> inline confirmation card.
3. **Header:** `TopAppHeader` (`"Reset password"`, Back icon).
4. **Main Content:** Step A explanatory copy + Email input; Step B 6-digit OTP boxes + New Password + password rule checklist (`>= 8 chars`) + confirmation step (`password_reset_success` layout).
5. **Primary Action:** `"Send recovery code"` (Step A) -> `"Update password"` (Step B) -> `"Back to Sign In"` (Success).
6. **Secondary Actions:** `Resend code` (60s cooldown), Back to Login.
7. **Components:** `TopAppHeader`, `TextInputField`, 6-box OTP input, inline checklist, `PrimaryButton`.
8. **Typography:** `headline-md` headings, `body-md` explanation, `mono-sm` timer.
9. **Colors:** Generic `secondaryContainer` / neutral toast (`"If an account matches this email, a code was sent"`) avoiding account enumeration.
10. **Spacing:** `16dp` margins, `16dp` between Step B blocks.
11. **Navigation:** Completion resets navigation cleanly to `SCR-AUTH-05` with success banner.
12. **Loading / Empty / Error / Disabled:** Standard button spinner; wrong/expired OTP keeps email & prompts retry; submit disabled if rules fail.
13. **Accessibility:** Live password requirement checklist updates screen readers cleanly (`"Minimum 8 characters, met"`).
14. **Stitch Mapping:** `forgot_password`, `reset_password`, `password_reset_success`.

#### `SCR-AUTH-07` — Under-18 Age Restriction Notice *(New MVP Design Required)*
1. **Purpose:** Enforce India DPDP Act 2023 `18+` baseline when DOB calculation yields `< 18` years, discarding PII cleanly.
2. **Layout:** Centered single-column calm info screen on `#F6FAFE` canvas (`max-width: 358dp`).
3. **Header:** Minimal top close (`×`) returning to `SCR-AUTH-02`.
4. **Main Content:** `64×64dp` circular Ocean Teal shield icon (`#8EE0FD` / `#00647B`), headline `"Extroly is 18+ only"` (`headline-md`), calm 2-paragraph explanation referencing safe real-world meetups & India's data protection law, confirming no personal data was stored.
5. **Primary Action:** `PrimaryButton` (`"Got it"` -> `SCR-AUTH-02`).
6. **Secondary Actions:** `Read Privacy Policy` link modal.
7. **Components:** `EmptyState`-patterned notice card, `PrimaryButton`, `TertiaryButton`.
8. **Typography:** `headline-md` title; `body-md` neutral copy (`#434655`).
9. **Colors:** `#F6FAFE` bg, `#FFFFFF` inner card, `#00677F` calm trust palette (never angry error red).
10. **Spacing:** Generous `24dp` card padding, `16dp` vertical stacking.
11. **Navigation:** Clears registration draft completely before exiting back to Welcome.
12. **Loading / Empty / Error / Disabled:** Local static UI (always available).
13. **Accessibility:** Focus lands immediately on heading `"Extroly is 18+ only"`.
14. **Stitch Mapping:** **No Stitch match** (new design documented in Section 21).

#### `SCR-ONB-01` — Setup Step 1: Basics & Photo
1. **Purpose:** Establish friendly display name, optional square avatar (EXIF-stripped), and short hobby bio (`<= 180` chars).
2. **Layout:** `WizardStepBar` (`Step 1 of 4`, `25%` progress) -> scrollable white sheet with centered avatar picker + name/bio inputs + fixed bottom CTA bar.
3. **Header:** Progress header `"Step 1 of 4"` (`label-md` `#434655`) + `25%` Cobalt fill bar; no Skip on Display Name.
4. **Main Content:** `96×96dp` circular avatar vessel (`#E0E1F4` initials fallback + bottom-right `32dp` Cobalt edit icon), `"Upload photo (recommended)"` tip, Display Name input (`2–40` chars), Bio textarea (`<= 180` chars) with live `mono-sm` counter (`0/180`), tap-to-append prompt chips (`+ New to Pune`, `+ Weekend trekker`, `+ Badminton`, `+ Board games`).
5. **Primary Action:** Sticky footer `PrimaryButton` (`"Continue"`).
6. **Secondary Actions:** `"Skip photo for now"` inline link below avatar ring.
7. **Components:** `WizardStepBar`, `Avatar (editable)`, `ImagePickerCropModal`, `TextInputField`, prompt chips, `PrimaryButton`.
8. **Typography:** `headline-md` step header, `title-sm` prompt label, `body-md` inputs, `mono-sm` counter.
9. **Colors:** `#FFFFFF` canvas, `#F0F4F8` inputs, `#E0E1F4` avatar vessel.
10. **Spacing:** `16dp` margins, `20dp` avatar-to-fields gap, `8dp` prompt chip wrap gap.
11. **Navigation:** Advances to `SCR-ONB-02`. Hardware back offers `"Save progress & pause"` (safe resume later).
12. **Loading:** Photo upload renders circular progress overlay over `96dp` avatar without blocking Name/Bio typing.
13. **Empty:** Photo defaults cleanly to color-tinted initials (`AK`).
14. **Error:** Photo >5 MB or R2 failure triggers inline `"Couldn't upload photo — Retry or Skip"` banner.
15. **Disabled:** `Continue` disabled while Display Name `< 2` chars or active upload running.
16. **Accessibility:** Photo picker button announces `"Add profile photo, optional"`; chip taps announce appended bio text.
17. **Stitch Mapping:** Combines `setup_about_you` + `setup_add_profile_photo` (renumbered `Step 1 of 4`).

#### `SCR-ONB-02` — Setup Step 2: Interests
1. **Purpose:** Collect `>= 3` Level-1 hobby categories to seed deterministic Home feed scoring.
2. **Layout:** `WizardStepBar` (`Step 2 of 4`, `50%`) -> scrollable category chip matrix -> sticky footer showing selection counter (`"2/3 selected"`) + `Continue`.
3. **Header:** Back button (`SCR-ONB-01`) + `"Step 2 of 4"`.
4. **Main Content:** Headline `"What gets you out of the house?"`, subtext `"Pick at least 3 interests to tailor your Pune feed"`, optional quick keyword filter, multi-select interest pills with Material icons (`Sports & Fitness`, `Cafes & Food`, `Outdoors & Treks`, `Board Games`, `Art & Design`, `Books & Films`, `Wellness & Yoga`, `Music & Indie`, `Tech & Startups`, `Photography`, `Cycling`, `Running`).
5. **Primary Action:** `PrimaryButton` (`"Continue · 3 selected"`).
6. **Secondary Actions:** Search filter reset.
7. **Components:** `WizardStepBar`, `FilterChip` (with icon, `>= 44dp` touch height), `PrimaryButton`.
8. **Typography:** `headline-md` prompt, `body-sm` hint, `label-md` pills, `mono-sm` `"3+ required"` badge.
9. **Colors:** Unselected pill `#F0F4F8` + `#C4C5D7`; Selected pill `#1D4ED8` + `#FFFFFF` icon/text (instant `100ms` pop).
10. **Spacing:** `16dp` margins, `10dp` horizontal/vertical chip spacing, `100dp` bottom scroll clearance.
11. **Navigation:** Advances to `SCR-ONB-03`; Back returns to `SCR-ONB-01` keeping selections.
12. **Loading:** Skeleton pill grid on master interest list fetch (`~200ms`).
13. **Empty:** If local interest search yields zero hits -> `"Show all interests"`.
14. **Error:** Network fail on taxonomy fetch shows compact `Retry` card.
15. **Disabled:** `Continue` stays `#E4E9ED` disabled with caption `"Select 1 more interest"` until `count >= 3`.
16. **Accessibility:** Each chip exposes `accessibilityRole="checkbox"` and `accessibilityState={{ checked }}`.
17. **Stitch Mapping:** `setup_choose_your_interests` (renumbered `Step 2 of 4`; skip sub-tags `[Phase 2]`).

#### `SCR-ONB-03` — Setup Step 3: Pune Neighborhood & Radius
1. **Purpose:** Anchor user's home locality & discovery radius (`2/5/10/20 km`) cleanly without forcing OS GPS access.
2. **Layout:** `WizardStepBar` (`Step 3 of 4`, `75%`) -> Pune locality picker + radius slider/pills -> non-intrusive `"Use current neighborhood"` button -> sticky footer.
3. **Header:** Back (`SCR-ONB-02`) + `"Step 3 of 4"`.
4. **Main Content:** `"Where in Pune are you based?"`, privacy reassurance chip (`"Only your neighborhood area shows publicly — never your address"`), `"Detect my neighborhood"` `SecondaryButton` (triggers `PrePermissionModal` before OS GPS prompt), searchable Pune neighborhood grid (`Koregaon Park`, `Baner`, `Kothrud`, `Viman Nagar`, `Deccan`, `Aundh`, `Shivajinagar`, `Wakad`, `Kharadi`, `Pashan`, `Hinjewadi`, `Magarpatta`), and Radius selector (`2 km`, `5 km` default, `10 km`, `20 km`).
5. **Primary Action:** `PrimaryButton` (`"Continue"`).
6. **Secondary Actions:** `"Detect my neighborhood"`, `"Skip GPS"` (select manually).
7. **Components:** `WizardStepBar`, `SearchBar`, locality `FilterChip` list, segmented radius pills, `PrePermissionModal`.
8. **Typography:** `headline-md` title, `body-sm` privacy note, `label-md` locality pills, `mono-sm` `5 km` radius pills.
9. **Colors:** Trust callout uses `#8EE0FD` container + `#00647B` text + `shield` icon; selected locality uses `#1D4ED8`.
10. **Spacing:** `16dp` margins, `16dp` section breaks, `8dp` grid chips.
11. **Navigation:** Advances to `SCR-ONB-04`.
12. **Loading:** Brief spinner beside `"Detecting neighborhood..."` on GPS grant.
13. **Empty:** Locality search empty shows `"Can't find area? Pick nearest Pune hub"`.
14. **Error / Permission Denied:** If GPS denied, shows calm inline banner (`"Location off — using your selected area: Baner. You can update this anytime in Settings"`) and never re-prompts in a loop.
15. **Disabled:** `Continue` disabled until 1 Pune neighborhood is chosen.
16. **Accessibility:** Pre-permission modal clearly describes `"While Using App"` scope before OS prompt fires.
17. **Stitch Mapping:** Combines `setup_location_setup` + `setup_location_permission` (omits `choose_your_language` `[Future]`).

#### `SCR-ONB-04` — Setup Step 4: Preview & Finish
1. **Purpose:** Confirm exact public card appearance (proving zero email/DOB/GPS leakage) and complete onboarding.
2. **Layout:** `WizardStepBar` (`Step 4 of 4`, `100%`) -> centered Public Profile Card preview + expandable optional progressive setup accordion -> sticky CTA.
3. **Header:** Back (`SCR-ONB-03`) + `"Step 4 of 4"`.
4. **Main Content:** Public Card frame (`#F0F4F8`, `radius: 20dp`) previewing Avatar, Name, `"Baner, Pune"`, Bio, Interest chips, and clear trust badge (`"Email & DOB stay private"`); expandable `"Add comfort & availability preferences (optional)"` accordion containing Group Size (`2–4`, `5–10`, `10+`), Comfort tags (`Beginner friendly`, `Alcohol-free`), and Time Slots (`Weekday evenings`, `Weekend mornings`).
5. **Primary Action:** `PrimaryButton` (`"Finish & explore Pune"`).
6. **Secondary Actions:** `"Edit steps"` link jumping back cleanly; toggle optional preferences accordion.
7. **Components:** `WizardStepBar`, Profile Preview Card, collapsible Accordion, `FilterChip`, `PrimaryButton`.
8. **Typography:** Preview name `headline-md`, meta `body-sm`, privacy label `label-sm`.
9. **Colors:** White outer canvas `#FFFFFF`, tinted card `#F0F4F8`, verified shield `#00677F`.
10. **Spacing:** `16dp` margins, `16dp` card padding, `20dp` accordion gap.
11. **Navigation:** `POST /profiles/me/complete` succeeds -> `router.replace('/(tabs)')` (`SCR-HOME-01`).
12. **Loading:** Button shows `"Setting up your circle..."`.
13. **Empty:** Bio hidden cleanly inside preview card if skipped (never displays `"No bio"`).
14. **Error:** Save failure stays on `SCR-ONB-04` with `Retry` preserving optional prefs.
15. **Disabled:** Locked during API submit.
16. **Accessibility:** Summary announced cleanly (`"Your public card shows Aarav Kulkarni, Baner Pune, 4 interests. Email and date of birth are hidden"`).
17. **Stitch Mapping:** Merges `setup_profile_preview` + `setup_profile_completion_success` + optional `setup_social_preferences`/`setup_availability_preferences`.

---

### 12.2 Home, Explore & Map Screens (`SCR-HOME-01`, `SCR-EXP-01..03`, `SCR-SAV-01`)

#### `SCR-HOME-01` — Home Feed
1. **Purpose:** High-clarity daily entry point showcasing Pune plans (`Today`, `Recommended`, `Nearby`, `Trending`) and seed Communities.
2. **Layout:** `home/code.html` exact choreography: Illustrated Pune Hero (`256dp` height, `#2C3134B3` scrim) -> overlapping white main sheet (`-mt-20dp`, `radius-t-2xl: 28dp`) above persistent `BottomTabBar`.
3. **Header:** Top row inside hero (`insets.top + 12dp`): Left `EXTROLY` white pill + Neighborhood pill (`Pune · Baner v` -> `SCR-EXP-03`); Right white circles: Bell icon (`SCR-NOT-01`, Cobalt unread dot) + quick Inbox shortcut (`SCR-MSG-01` **or** single Bell icon — standardize on Bell icon only here because Inbox owns Tab 4 directly below, keeping top bar cleaner!). Bottom hero displays `"Hello <FirstName>,"` (`label-md`) + `"Good plans start close by"` (`headline-lg` `#FFFFFF`).
4. **Main Content:** Overlapping sheet contains: (a) Pill SearchBar (`SCR-EXP-01` trigger), (b) 4-col circular Category Strip (`Wellness, Cafes, Sports, Outdoors` + `More` pill), (c) Horizontal `Happening Today / Tonight` strip (`Today` variant cards), (d) Vertical `Recommended for You` & `Plans Near You` list (`ActivityCard` default horizontal rows), (e) `Trending in Pune` strip, (f) `Communities List` preview (`CommunityCard` + `Join` CTA, `See all -> SCR-COM-01`). **Exclude Stitch Phase 2 `Suggested People` strip.**
5. **Primary Action:** Tap any `ActivityCard` -> `SCR-ACT-01`.
6. **Secondary Actions:** Switch Pune Neighborhood (`SCR-EXP-03`), tap Category circle -> pre-filtered `SCR-EXP-01`, tap Bookmark icon on card (optimistic save toggle + toast `"Saved"` / `"Removed"`), tap Community card (`SCR-COM-02`).
7. **Components:** `TopAppHeader (IllustratedHero)`, `SearchBar`, 4-col Category Icons, `SectionHeader`, `ActivityCard` (`FeedList` & `CompactHorizontal`), `CommunityCard`, `OfflineStatusBanner`, `BottomTabBar`.
8. **Typography:** Hero `headline-lg`; Section headers `headline-sm`; Card titles `title-md`; Spots `mono-sm`.
9. **Colors:** Hero `#00677F` + scrim; main sheet `#FFFFFF`; cards `#F0F4F8`; category icon strokes `#0037B0`/`#00677F`.
10. **Spacing:** `16dp` margins, `24dp` vertical gaps between major sections, `12dp` between vertical cards, `96dp` bottom padding.
11. **Navigation:** Top-level Tab 1. Child pushes (`SCR-ACT-01`, `SCR-COM-02`, `SCR-NOT-01`) sit above tab bar cleanly.
12. **Loading:** 4 skeleton horizontal card shapes + circle placeholders matching exact layout (`#E4E9ED`).
13. **Empty:** Radius empty card `"No plans within 5 km of Baner yet"` with `Expand to 15 km` + `Create a plan` (`SCR-CRT-01`).
14. **Error:** Non-destructive error card `"Couldn't load Pune plans"` + `Retry`, preserving cached sections above if available; offline shows top `OfflineStatusBanner`.
15. **Disabled:** Bookmark icon disables momentarily per-row during API mutation if offline (`Toast: "Connect to save"`).
16. **Accessibility:** Top hero scrim guarantees `>7:1` contrast; each section has `accessibilityRole="header"`; `See all` links carry distinct labels (`"See all plans near you"`).
17. **Stitch Mapping:** `home/code.html` (corrected: Tab 4 = `Inbox`, deduplicated top message icon optional, bundled local hero art replacing `lh3.googleusercontent.com`).

#### `SCR-EXP-01` — Explore: List & Search
1. **Purpose:** Structured Pune search, multi-axis filtering, sorting, and `List | Map` switching.
2. **Layout:** Sticky top white bar (`SearchBar` + `List | Map` segmented pill toggle) + horizontal scrollable Quick Filter Chip bar (`Filters (2)`, `Sort`, `Category`, `Today`, `Free`) -> scrollable vertical list of `ActivityCard` items above `BottomTabBar`.
3. **Header:** Solid `#FFFFFF` sticky header (`padding: 12dp 16dp`, `1px` `#C4C5D7` bottom divider) with Search input (`300ms` debounce) & `List | Map` toggle (`Map` -> `SCR-EXP-02`).
4. **Main Content:** Active filter chips strip (`×` clearable), total count header (`"18 plans in Pune"` in `label-md`), infinite-scroll list of `ActivityCard` rows, and bottom Communities directory banner link (`"Looking for recurring hobby groups? Browse Pune Communities ->"`).
5. **Primary Action:** Tap `ActivityCard` -> `SCR-ACT-01`.
6. **Secondary Actions:** Open `FilterBottomSheet` (`Category`, `Date Window`, `Distance`, `My Interests`, `Cost Type`, `Vibe tags`), open `SortBottomSheet` (`Recommended | Soonest | Nearest | Filling Fast`), remove individual filter pill, bookmark card, switch to `Map`.
7. **Components:** `SearchBar`, `SegmentedTabPills (List | Map)`, `FilterChip`, `ActivityCard`, `FilterBottomSheet`, `SortBottomSheet`, `EmptyState`, `BottomTabBar`.
8. **Typography:** Title/Search `body-md`; Sort/Count `label-md`; cards `title-md` / `body-sm` / `mono-sm`.
9. **Colors:** Canvas `#F6FAFE` or `#FFFFFF`, card containers `#F0F4F8`, active filter chips `#1D4ED8` fill / `#FFFFFF` text (or `#8EE0FD` / `#00647B` secondary active toggle).
10. **Spacing:** `16dp` margins, `8dp` chip spacing, `12dp` card vertical gap, `96dp` bottom clearance.
11. **Navigation:** Top-level Tab 2; preserves active filters/search string in Zustand across `List <-> Map` and back navigation from `SCR-ACT-01`.
12. **Loading:** Filter switch dims existing list (`0.5` opacity) or shows `5` card skeletons; infinite scroll footer shows inline `24dp` Cobalt spinner.
13. **Empty:** `EmptyState` (`"No badminton plans in Kothrud tonight"`), active removable filter chips, `Clear all filters`, and secondary CTA `"Start this plan yourself"` (pre-fills `SCR-CRT-01`!).
14. **Error:** Preserves search string & filters inside inline error card + `Retry`.
15. **Disabled:** Infinite load pauses when offline (`"Showing cached results"`).
16. **Accessibility:** `List | Map` exposes `accessibilityRole="tab"` & `selected`; SearchBar announces live result count after filter commit.
17. **Stitch Mapping:** Consolidates `explore`, `category_landing`, `category_detail`, `recommended_for_you`, `nearby_activities`, `trending_activities`, `today_s_activities`, `tonight_s_activities`, `this_weekend`, `free_activities`, `activity_search_results`, `activity_search_empty_state`, `activity_search_loading_error`.

#### `SCR-EXP-02` — Explore: EXTROLY Map *(Full Spec Also Detailed in Section 14)*
1. **Purpose:** Spatial visualization of upcoming Pune public activity pins & clusters with privacy-preserving approximate location context.
2. **Layout:** Full-bleed interactive `@rnmapbox/maps` canvas bounded at top by floating Search + `List | Map` toggle + category chip strip, and anchored at bottom (above `BottomTabBar`) by floating `Near me` FAB + draggable `MapPreviewCard` on pin selection.
3. **Header:** Floating semi-opaque white row (`top: insets.top + 12dp`, `px: 16dp`) matching `SCR-EXP-01` Search & toggle seamlessly.
4. **Main Content:** Vector Pune map styled subtly in Ice Blue water/parks (`#E4E9ED`/`#F0F4F8`), category-coded public Activity Pin pills (`Free · KP`, `₹150 · Baner`), Cobalt numeric cluster circles (`5`), centered `"Search this area"` floating pill (appears on pan `> 1.5 km`), and pinned bottom Preview Card when a marker is tapped. **Zero personal user dots or avatars on the map.**
5. **Primary Action:** Tap pin -> open `MapPreviewCard`; tap `"View plan"` on Preview -> `SCR-ACT-01`.
6. **Secondary Actions:** Tap cluster (smooth zoom or cluster list sheet), tap `Search this area`, tap `Filters`, tap `Near me` (`PrePermissionModal`), switch to `List` (`SCR-EXP-01`).
7. **Components:** Mapbox `MapView` + `ShapeSource`, Custom Marker Pins, Cluster Bubbles, `MapPreviewCard`, floating `IconButton (my_location)`, `BottomTabBar`.
8. **Typography:** Pin price/cost labels `label-md` or `mono-sm`; Preview sheet `title-md`, `body-sm`, `mono-sm`.
9. **Colors:** Selected pin `#1D4ED8` + `2dp` `#FFFFFF` outline; unselected pin `#FFFFFF` + `1px` `#C4C5D7` border + `#0037B0`/`#00677F` category icon.
10. **Spacing:** Map floats edge-to-edge; controls respect `16dp` margins + `80dp` bottom clearance above Tab Bar.
11. **Navigation:** Shares Tab 2 with `SCR-EXP-01`.
12. **Loading:** Top slim floating pill (`"Updating Pune pins..."`) keeping existing markers interactive.
13. **Empty:** Centered bottom floating sheet `"No upcoming plans in this area"` + `Zoom out to all Pune` + `Create plan here`.
14. **Error / Permission Denied:** (a) Tile/API failure shows `"Map couldn't load — Switch to List View"` CTA card; (b) GPS denied centers calmly on selected Pune neighborhood with toast.
15. **Disabled:** Disabled `"Near me"` spins only during location fetch.
16. **Accessibility:** Each rendered pin & cluster has screen-reader accessible sibling/cluster list summary (`"5 plans clustered near Koregaon Park"`), ensuring map discovery works seamlessly with VoiceOver/TalkBack!
17. **Stitch Mapping:** `explore_map`, `map_activity_preview`, `map_filter`, `location_permission_denied` *(Corrected: Tab 4 = `Inbox`, hide unjoined `"Meeting point"` & `"Directions"` links on `map_activity_preview`)*.

#### `SCR-EXP-03` — Pune Neighborhood Picker
1. **Purpose:** Switch user's active Pune discovery locality & radius quickly from Home or Explore headers.
2. **Layout:** Modal `BottomSheet` (`80%` height) or pushed modal with search bar, `"Use current area (GPS)"` banner, locality list rows (`radio` selection), and bottom radius selector (`2/5/10/20 km`) + `Apply`.
3. **Header:** Modal title `"Choose Pune area"` (`headline-md`) + close `×` circle button (`44dp` hitSlop).
4. **Main Content:** Search localities input, `"Detect my area"` GPS pill, grouped Pune zones (*Central: Deccan, FC Road, Shivajinagar; West: Baner, Balewadi, Aundh, Kothrud, Pashan, Wakad; East: Koregaon Park, Kalyani Nagar, Viman Nagar, Kharadi, Magarpatta*), and Radius pills.
5. **Primary Action:** `PrimaryButton` (`"Show plans in Baner"`).
6. **Secondary Actions:** `"Use current GPS neighborhood"`, Search clear.
7. **Components:** `BottomSheet`, `SearchBar`, radio list rows, Radius `FilterChip` bar, `PrimaryButton`.
8. **Typography:** `headline-md` title; `title-sm` neighborhood; `mono-sm` radius (`5 km`).
9. **Colors:** Selected row highlights `#F0F4F8` with `#0037B0` checkmark icon.
10. **Spacing:** `16dp` padding, `52dp` row height (`>= 48dp` touch target).
11. **Navigation:** Dismisses back to `SCR-HOME-01` or `SCR-EXP-01` updating TanStack Query location keys immediately.
12. **Loading / Empty / Error / Disabled:** GPS detect shows inline spinner; search empty shows `"Pune-only during launch — pick nearest locality"`; denial keeps manual list usable.
13. **Accessibility:** Radio list items use `accessibilityRole="radio"` + `checked`.
14. **Stitch Mapping:** Combines `search_location` + `choose_city` (filtered to Pune neighborhoods at launch).

#### `SCR-SAV-01` — Saved Activities
1. **Purpose:** Personal bookmark collection of interesting Pune plans (`Explore later` or full plans saved for openings).
2. **Layout:** Sticky white bar -> single-column scrollable list of `ActivityCard` items (`Saved` variant with active filled bookmark icon).
3. **Header:** Back (`SCR-PRO-01`), Title `"Saved Plans"` (`headline-sm`), item count badge (`mono-sm`).
4. **Main Content:** Vertical cards sorted by soonest start time; past/cancelled saved plans show crisp muted status badge (`"Ended"` or `"Cancelled"`) with easy `"Remove"` tap.
5. **Primary Action:** Tap card -> `SCR-ACT-01`.
6. **Secondary Actions:** Tap filled bookmark icon (`Remove saved` -> instant optimistic removal with `"Removed — Undo"` `ToastBanner`).
7. **Components:** `TopAppHeader`, `ActivityCard` (Saved variant), `ToastBanner`, `EmptyState`.
8. **Typography:** `headline-sm` title, `title-md` card headings, `mono-sm` dates/spots.
9. **Colors:** `#F6FAFE` background, `#FFFFFF` cards (`#F0F4F8` alt), filled Cobalt bookmark icon (`#0037B0`).
10. **Spacing:** `16dp` margins, `12dp` card gap.
11. **Navigation:** Pushed from `SCR-PRO-01` (`Saved` shortcut); bottom tabs hidden.
12. **Loading:** 4 card skeletons.
13. **Empty:** `EmptyState` (`"No saved plans yet"`, bookmark icon, `"Tap the bookmark icon on any plan to save it for later"`, `"Explore Pune plans"` CTA).
14. **Error:** Inline `Retry`; offline serves cached saved items read-only.
15. **Disabled:** Bookmark remove shows gentle toast if offline.
16. **Accessibility:** Bookmark button reads `"Remove Sunrise Breathwork from saved"`.
17. **Stitch Mapping:** Consolidates `saved_activities` + `remove_saved_activity` + `saved_empty_state`.

---

### 12.3 Activities, Creation & Management Screens (`SCR-ACT-01..04`, `SCR-CRT-01..05`)

#### `SCR-ACT-01` — Activity Detail *(9-State Adaptive Detail View)*
1. **Purpose:** Primary decision screen showing full plan clarity (*What, When, Where [masked vs exact], Cost, Spots, Host, Attendees*) and driving join/manage conversion.
2. **Layout:** `activity_detail/code.html` layout: Illustrated category/photo hero (`288dp` height) -> overlapping white sheet (`-mt-24dp`, `radius-t-2xl: 28dp`) -> fixed white Sticky CTA Footer (`bottom: 0`).
3. **Header:** Floating top circles over hero (`Back` left, `Bookmark` + `Share` + `... Menu` right — **all `36dp` visual circles with `48dp` hitSlop**). Overflow opens `Report Activity`, `Meet Safely Guide`, `Emergency Info` (and Host actions `Edit`, `Cancel`, `Mark Complete` if host).
4. **Main Content:**
   - Cancellation/Completed/Joined alert banner at top when applicable (`errorContainer` for Cancelled, `successContainer` for `"You're going!"`).
   - Overlapping `AvatarStack` (`+N`) + Dark pill (`"6/10 going"` in `#2C3134` / `#EDF1F5` or `tertiaryContainer` if `1 spot left`).
   - Category pill + max 2 Vibe pills (`Beginner friendly`), `headline-lg` Title.
   - Unified Schedule & Public Venue `#F0F4F8` Card (`20dp` radius): Date/Time (`calendar_today`, `mono-sm`) + Venue Name & Neighborhood (`location_on`) + small `Map` pill (opens map overview **without** revealing locked gate pin).
   - **Conditional Meetup Point Box:** If **not joined**: soft `#F0F4F8` lock card `"Exact meeting gate & directions unlock after joining"`. If **Host or Confirmed**: `#8EE0FD` / `#F0F4F8` unlocked card displaying exact `meeting_point_instructions` + `Directions` CTA (`SCR-ACT-03`).
   - `Descriptions` section (`body-md` + Rules/Guidelines + `Cost` note `"Free"` or `"Est. ₹200 split at venue"`).
   - Host Trust Card: `44dp` Avatar, Name, `Verified Email` checkmark (`#0037B0`), **`"Hosted 18 plans"`** *(REMOVE Stitch `4.9★` public star rating `[Phase 2]`)*. Tapping Host -> `SCR-PPL-01`.
   - Participants Preview link (`See all 6 -> SCR-ACT-02`) + Linked Community pill if attached (`SCR-COM-02`).
5. **Primary Action (9-State Conditional Sticky Footer):**
   - `Open & Spots > 0`: `PrimaryButton` (`"Join plan · Free"` or `"Join plan · Est. ₹200"`).
   - `Approval Required & Spots > 0`: `PrimaryButton` (`"Request to join"` -> opens intro note modal).
   - `Joined (Confirmed)`: `PrimaryButton` (`"Open Activity Chat"` -> `SCR-MSG-02`) + `"Leave plan"` inside top menu or subtle secondary button.
   - `Pending Request`: Disabled button (`"Request pending"`) + Secondary compact `"Withdraw"`.
   - `Full`: Disabled `"Activity Full"` + Secondary `"Browse similar"` (`SCR-EXP-01` same category). *(NO Waitlist button in MVP `[Phase 2]`.)*
   - `Host Own Plan`: `PrimaryButton` (`"Manage requests (2)"` / `"View participants"`) + `"Open Chat"`.
   - `Expired / Completed`: Disabled `"Plan ended"` or `"Share private feedback"` (`SCR-ACT-04` if attendee).
   - `Cancelled`: Disabled `"Cancelled by host"` + `"Explore backup plans"`.
   - `Blocked Relationship`: Replaces entire view with generic `"This plan is unavailable"` `EmptyState` (never leaks who blocked whom).
6. **Secondary Actions:** Save, Share, Leave Plan (`ConfirmDialog`), Open Meetup Directions (`SCR-ACT-03`), Report (`SCR-SAF-05`), Safety Tips.
7. **Components:** `TopAppHeader (IllustratedHero)`, `AvatarStack`, `PillBadge`, `SafetyChecklistSheet`, Request Intro Modal, `ConfirmDialog`, `PrimaryButton`.
8. **Typography:** Title `headline-lg`; Section headers `title-md`; Dates/Distance `mono-sm`; Host trust `label-md`.
9. **Colors:** Hero secondary teal/illustration; `#FFFFFF` main sheet; `#F0F4F8` detail box; sticky bar `#FFFFFF` + `#1D4ED8` (default) / `#00677F` (joined chat) CTA.
10. **Spacing:** `16dp` margins, `20dp` vertical gap between main sections, `100dp` bottom scroll clearance.
11. **Navigation:** Pushes onto root stack (bottom tabs hidden); deep link ready.
12. **Loading:** Full-height hero + card shimmer skeletons preserving layout.
13. **Empty / Unavailable:** Deleted/Blocked plan shows clean unavailability state + `Explore Pune plans`.
14. **Error:** `409 ACTIVITY_FULL` race conflict shows friendly modal `"The last spot was just claimed"` -> `Save` or `Browse similar`.
15. **Disabled:** Full, Pending, Cancelled, or Offline disables Join CTA clearly (`#E4E9ED`).
16. **Accessibility:** Locked meetup box announces clear helper state; attendee avatar stack has single consolidated label (`"6 people going, tap to view all"`).
17. **Stitch Mapping:** `activity_detail`, `activity_rules`, `activity_join_confirmation`, `request_to_join`, `join_success`, `activity_full`, `activity_cancelled`, `cancel_participation` *(Stripped: `4.9★`, Check-in QR, Waitlist)*.

#### `SCR-ACT-02` — Participants & Join Requests
1. **Purpose:** Display confirmed roster to members and give Peer Hosts a clean request-approval + participant-removal console.
2. **Layout:** Sticky top bar -> segmented filter tabs (Host sees `Requests (2) | Confirmed (6)`; Participants see simple `Confirmed Roster (6)` list).
3. **Header:** Back (`SCR-ACT-01`), Title `"Who's joining"` (or `"Manage participants"` for Host), spot fraction pill (`"6/10"` in `mono-sm`).
4. **Main Content:**
   - **Host Pending Requests Queue *(Missing in Stitch — Designed Cleanly Here)*:** Stacked `#F0F4F8` request cards (`radius: 20dp`, `padding: 16dp`): `48dp` Avatar, Display Name + Neighborhood, `Shared Interests (3)`, `Attended 4 plans`, quoted intro note (`"Beginner runner staying near KP!"`), Timestamp, and side-by-side `Decline` (`SecondaryButton` outline) + `Approve` (`PrimaryButton`).
   - **Confirmed Roster:** `PersonRow` list (`Host` badge on creator, `Tap -> SCR-PPL-01`); Host sees `...` menu (`Remove from plan`, `Block`, `Report`).
5. **Primary Action:** Host `Approve` / `Decline` per request card; Participant tap row -> `SCR-PPL-01`.
6. **Secondary Actions:** Host `Remove participant` (opens mandatory `ConfirmDialog` with reason: *Disruptive, Unresponsive, Duplicate, Other*).
7. **Components:** `TopAppHeader`, `SegmentedTabPills`, Request Decision Cards, `PersonRow`, `ConfirmDialog`, `EmptyState`.
8. **Typography:** Title `headline-sm`; Names `title-sm`; Intro note `body-sm` italic; Counts `mono-sm`.
9. **Colors:** `#FFFFFF` canvas, `#F0F4F8` request cards, `#8EE0FD` `"Host"` pill, `#BA1A1A` remove/block menu actions.
10. **Spacing:** `16dp` margins, `12dp` card gap.
11. **Navigation:** Pushes from `SCR-ACT-01` or `Join Request` push notification.
12. **Loading:** 4 skeleton person cards.
13. **Empty:** Requests tab empty shows `"All caught up — no pending join requests"`.
14. **Error:** Approving when last spot filled concurrently (`409`) shows `"Activity is now full — increase capacity to approve more"` + auto-closes pending badge.
15. **Disabled:** Disabled Approve button while capacity `== max` (unless Host increases capacity in `SCR-CRT-05`).
16. **Accessibility:** Decision buttons explicitly scoped (`"Approve Priya Deshmukh"`, `"Decline Priya Deshmukh"`).
17. **Stitch Mapping:** `participant_list` + `join_request_notification` (`host_participant_management` excluded due to paid-ticket clutter; unified request queue is a **Missing Screen Design** noted in Section 21).

#### `SCR-ACT-03` — Directions & Meeting Point *(Confirmed / Host Only)*
1. **Purpose:** Provide exact meetup gate text and zero-confusion handoff to external turn-by-turn navigation without leaking to non-attendees.
2. **Layout:** Sticky bar -> upper Mapbox mini-map preview (`240dp` height, single exact venue pin) -> bottom detail sheet housing exact gate instructions, landmark photo/notes, copy address CTA, and `Open in Google Maps / Apple Maps`.
3. **Header:** Back (`SCR-ACT-01`), Title `"Meeting point"`, right `Emergency Info` shield button (`SCR-SAF-03`).
4. **Main Content:** Public venue name, full street/landmark address, highlighted **Exact Meetup Gate Card** (`bg: #8EE0FD` / `on: #00647B`, `push_pin` icon, e.g., `"Wait near Lane 2 Bamboo Gate coffee stand — Host wearing cobalt cap"`), rounded distance (`~1.4 km`), and Copy Address pill.
5. **Primary Action:** Sticky full-width `PrimaryButton` (`"Open in Maps"` -> native Maps URI intent).
6. **Secondary Actions:** `"Copy address"`, `"Open Activity Chat"` (`SCR-MSG-02`).
7. **Components:** Mini Mapbox view, highlighted meetup banner, `PrimaryButton`, `SecondaryButton`, `ToastBanner`.
8. **Typography:** Venue `headline-md`; Gate note `body-md` SemiBold; Address `body-sm`.
9. **Colors:** Highlighted gate container `#8EE0FD` + `#00647B` text ensuring unmistakable visual emphasis before meetup.
10. **Spacing:** `16dp` margins, `16dp` card separation.
11. **Navigation:** Guarded route: non-confirmed deep links return `403` and redirect cleanly to `SCR-ACT-01`.
12. **Loading / Empty / Error:** If Mapbox mini-map offline, address + Exact Gate text + `"Copy"` still render cleanly from cache!
13. **Disabled:** Map launcher disabled only if coordinates corrupted (rare fallback uses address query).
14. **Accessibility:** Gate card flagged as primary landmark reading first below map.
15. **Stitch Mapping:** Combines `meeting_point`, `directions`, `location_details`.

#### `SCR-ACT-04` — Activity Completed & Private Feedback *(Participant + Host Variants)*
1. **Purpose:** Close real-world loop quietly—capturing private quality feedback, encouraging post-meetup `Connect` requests, and giving Hosts a lightweight completion/attendance toggle.
2. **Layout:** Top celebratory icon/header -> optional Host Attendance list (`Attended / No-show`, silent internal metric) -> 3 clean binary/pill quality prompts -> horizontal/vertical Co-Participants `Connect` list -> sticky `Submit Feedback` footer.
3. **Header:** Close `×` or Back -> Title `"Plan recap"`.
4. **Main Content:**
   - **Host Variant *(Missing in Stitch)*:** `"Mark Plan Complete"` confirmation banner + optional quiet attendee toggle pills (`Attended` vs `No-show` — explicitly captioned `"Private trust metric only — never shared publicly"`).
   - **Participant Private Feedback:** `"How did it go?"` (`headline-md`), 3 rapid tap pills (*Did it happen? `Yes / Host No-Show / Cancelled late`*, *Matched description? `Yes / Somewhat / No`*, *Welcoming group? `Yes / Neutral / Uncomfortable`*), optional `250`-char private comment, urgent safety escalation link (`SCR-SAF-05`). **No public 5-star ratings or review textboxes in MVP `[Phase 2]`.**
   - **Connect With Your Circle:** List of co-participants (`Connect` button right beside each person you didn't already connect with!).
5. **Primary Action:** `PrimaryButton` (`"Submit private feedback"` or `"Mark complete & finish"`).
6. **Secondary Actions:** Tap `Connect` next to co-participants, `Skip for now`, `Report a safety issue` (`SCR-SAF-05`).
7. **Components:** `TopAppHeader`, toggle pill selectors, `PersonRow` with `Connect` action, `TextInputField`, `PrimaryButton`.
8. **Typography:** `headline-md` title, `title-sm` questions, `body-sm` privacy caption, `label-md` pills.
9. **Colors:** `#F6FAFE` backdrop with crisp `#FFFFFF` feedback cards; `#146C2E` / `#DCFCE7` positive completion tint.
10. **Spacing:** `16dp` margins, `16dp` between prompt cards.
11. **Navigation:** Triggered via `T+2h` notification or Host `Mark Complete` -> exits to `SCR-HOME-01` or `SCR-PRO-02 (Past)`.
12. **Loading / Empty / Error:** Preserves answers on network fail + `Retry`.
13. **Disabled:** Submit disabled until `"Did it happen?"` binary selection made (if feedback form mode).
14. **Accessibility:** Privacy disclaimer read explicitly alongside attendance/feedback prompts.
15. **Stitch Mapping:** Merges `activity_completed` + `activity_feedback` (stripped public star ratings/QR codes; Host silent completion view is a **Missing Design** noted in Section 21).

#### `SCR-CRT-01` — Create Step 1: Details
1. **Purpose:** Fast first step of `<90s` Activity Creation capturing core title, category, cover, description, and join rule.
2. **Layout:** `WizardStepBar` (`Step 1 of 3` + preview checkpoint, `33%`) -> scrollable white form sheet -> fixed `"Next: Schedule & Venue"` footer.
3. **Header:** Close `×` (`ConfirmDialog: "Discard or keep draft?"` if dirty), `"Create a plan"` (`headline-sm`), `"Step 1 of 3"`.
4. **Main Content:** Optional Cover Upload card (`16:9` rounded `20dp`, auto-shows curated category illustration by default with `"Customize cover"` pill — so publishing never stalls without a photo!), Activity Title (`5–70` chars + `mono-sm` count), Category grid chips, Join Rule cards (*Open to all — instant spot* vs *Approval required — review requests first*), Description (`20–800` chars), optional Vibe tags (*Beginner friendly, Alcohol-free, Pet friendly*).
5. **Primary Action:** `PrimaryButton` (`"Next: Schedule & venue"`).
6. **Secondary Actions:** Upload/crop cover image (`ImagePickerCropModal`), reset to default illustration.
7. **Components:** `WizardStepBar`, Cover preview banner, `TextInputField`, `FilterChip`, Selectable Radio Cards, `PrimaryButton`.
8. **Typography:** `headline-sm` header, `label-md` form labels, `mono-sm` char counters (`14/70`).
9. **Colors:** Active radio card bordered `2px` `#1D4ED8` over `#F0F4F8`.
10. **Spacing:** `16dp` margins, `16dp` field vertical gaps, `100dp` bottom padding.
11. **Navigation:** Advances to `SCR-CRT-02`; auto-saves live edits into Zustand draft store.
12. **Loading:** Image compression & R2 presigned upload spinner inside cover frame (`UploadProgress`).
13. **Empty / Error / Disabled:** Offline disables image upload cleanly (default category art still works!); Next disabled until required valid bounds (`Title >= 5`, `Category chosen`, `Desc >= 20`, `Rule selected`).
14. **Accessibility:** Radio cards announce `role="radio"`, `"Open to all: anyone can claim a spot immediately"`.
15. **Stitch Mapping:** `create_step_1_details/code.html` *(skipped duplicate `create_activity` template hub)*.

#### `SCR-CRT-02` — Create Step 2: Schedule & Public Venue
1. **Purpose:** Enforce future date/time (`>= 30m` ahead, `<= 60d`) and **Public-Venue-Only** location safety rule.
2. **Layout:** `WizardStepBar` (`Step 2 of 3`, `66%`) -> Date/Time pickers -> **Public-Venue Safety Warning Callout** -> Pune Neighborhood + Public Venue Search + Interactive Pin Picker + Optional Exact Meetup Gate Note.
3. **Header:** Back (`SCR-CRT-01`), `"Step 2 of 3"`.
4. **Main Content:** Date picker (`min: today`, `max: +60 days`), Start Time + End Time (defaults `+2h`), `#FEF3C7` warning callout (`shield_person` icon: *"Public venues only — cafes, parks, turfs, libraries. Residential flats/PGs are strictly prohibited."*), Pune Neighborhood selector, Public Venue Name input (`>= 3` chars) + interactive Mapbox pin drag box (`180dp` height), Exact Meetup Instructions input (`<= 160` chars, clearly captioned `"Only revealed to joined attendees"`).
5. **Primary Action:** `PrimaryButton` (`"Next: Capacity & cost"`).
6. **Secondary Actions:** Auto-adjust end time helper, recenter mini-map.
7. **Components:** `WizardStepBar`, `PickerField`, Safety Warning Banner, Mini Mapbox Pin Selector, `TextInputField`, `PrimaryButton`.
8. **Typography:** `label-md` labels, `mono-sm` selected times, `body-sm` safety warning (`#78350F`).
9. **Colors:** Warning box `#FEF3C7` border `#9A5000`; residential keyword detection shifts Venue/Note border to `#BA1A1A` or `#9A5000` with explicit error (`"Remove private home/flat references — pick a nearby public cafe or park"`).
10. **Spacing:** `16dp` margins, `16dp` vertical stacking.
11. **Navigation:** Advances to `SCR-CRT-03`.
12. **Loading:** Geocoder search suggestions spinner (`Mapbox Geocoding` scoped to Pune bounding box).
13. **Empty / Error / Disabled:** Time `< now + 30 mins` triggers crisp inline validation below Start Time; Next disabled until valid time + neighborhood + public venue pin set.
14. **Accessibility:** Warning banner announces politely when residential keyword triggers (`liveRegion="polite"`).
15. **Stitch Mapping:** `create_step_2_schedule/code.html`.

#### `SCR-CRT-03` — Create Step 3: Capacity & Cost Info
1. **Purpose:** Configure safe group size (`2–30`), skill level, non-monetary cost transparency (`Free` vs `Split at venue`), and optional Seed Community link.
2. **Layout:** `WizardStepBar` (`Step 3 of 3`, `90%`) -> Stepper & Pill configuration -> sticky `"Preview plan"` button.
3. **Header:** Back (`SCR-CRT-02`), `"Step 3 of 3"`.
4. **Main Content:** Max Participants horizontal `[-]` `6` `[+]` stepper (`min 2`, `max 30` — `Host counts as 1` caption right beneath!), Skill Level pills (`All levels`, `Beginner`, `Intermediate`, `Advanced`), Cost Info toggle (`Free` vs `Shared / Venue Split`) -> conditional short cost input (`"e.g. ₹200 court split paid at venue"`, plain disclosure: `"Extroly does not process payments in MVP"`), Optional Guidelines (`<= 300` chars), and optional Community dropdown (for eligible community admins/members).
5. **Primary Action:** `PrimaryButton` (`"Preview plan"` -> `SCR-CRT-04`).
6. **Secondary Actions:** Quick preset spot buttons (`4`, `6`, `8`, `12`).
7. **Components:** `WizardStepBar`, Numeric Stepper (`48×48dp` `-`/`+` circles), `FilterChip`, `TextInputField`, `PrimaryButton`.
8. **Typography:** Stepper count `headline-lg` `Space Mono`; option headings `title-sm`; MVP no-checkout disclaimer `label-sm`.
9. **Colors:** Stepper `#F0F4F8` bg with `#1D4ED8` `+`/`-` circles.
10. **Spacing:** `16dp` margins, `20dp` option blocks.
11. **Navigation:** Advances to `SCR-CRT-04`.
12. **Loading / Empty:** Instant local draft state.
13. **Error / Disabled:** If `Shared Cost` selected without cost note -> inline required error; stepper `-` disabled at `2`, `+` at `30`.
14. **Accessibility:** Stepper exposes `accessibilityRole="adjustable"` and announces `"6 spots total including you as host"`.
15. **Stitch Mapping:** `create_step_3_participation/code.html`.

#### `SCR-CRT-04` — Create Preview & Publish
1. **Purpose:** Let Host verify exact live appearance (correctly displaying `1/<N> going`, fixing Stitch `0/6` bug) before atomic publish.
2. **Layout:** Yellow/Ice `"Preview Mode — Not live yet"` top strip -> exact `SCR-ACT-01` visual preview -> sticky dual footer (`Edit` Secondary + `Publish Plan` Primary).
3. **Header:** Back (`SCR-CRT-03`), `"Preview plan"`, quick step edit pills (`Details | Time | Spots`).
4. **Main Content:** Non-interactive preview of Hero, `1/6 going` pill, Title, Schedule/Venue box, Unlocked Gate box, Description, Cost tag, and Host card (`You`).
5. **Primary Action:** `PrimaryButton` (`"Publish plan"`).
6. **Secondary Actions:** `SecondaryButton` (`"Edit"` -> jumps back preserving draft).
7. **Components:** Preview banner, `SCR-ACT-01` layout components (read-only), `PrimaryButton`, `SecondaryButton`, Confirmation Sheet (`"Your plan is live in Pune!"` -> `View Plan` / `Done`).
8. **Typography & Colors:** Exact `SCR-ACT-01` hierarchy + calm `#8EE0FD` preview banner (`#00647B` text).
9. **Spacing:** `16dp` margins, `12dp` button split footer (`40% Edit / 60% Publish`).
10. **Navigation:** Publish success clears Zustand draft and opens `SCR-ACT-01` (`Published`); rate-limit/offline keeps entire draft intact!
11. **Loading:** `"Publishing..."` locks double-taps strictly (client idempotency key).
12. **Error / Disabled:** New-account limit (`<7d` account with active plan) triggers clear modal (`"You already have an active upcoming plan — manage or complete it first"`).
13. **Accessibility:** Reads `"Preview screen. Capacity 1 of 6 spots filled including host"`.
14. **Stitch Mapping:** `preview_activity/code.html` *(Fixed `0/6 going` bug -> `1/6 going`)*.

#### `SCR-CRT-05` — Edit / Cancel Activity (Host) *(New Unified Design)*
1. **Purpose:** Enable safe Host updates, meetup-point edits, capacity increases, and accountable cancellations with guaranteed participant notifications.
2. **Layout:** Sticky bar -> single scrollable form sheet grouping editable details, schedule/venue, meetup gate note, capacity (`min = currentJoined`), and bottom **Danger Zone (`Cancel Activity`)**.
3. **Header:** Back (`SCR-ACT-01`), `"Edit plan"`, top-right `Save` or sticky bottom CTA.
4. **Main Content:** Highlighted `"X people already joined — changes to time or venue will notify everyone"` callout if `joined > 1`; pre-populated inputs; quick `Change Meeting Point` highlighted block; `Cancel this plan` destructive trigger at bottom.
5. **Primary Action:** `PrimaryButton` (`"Save changes"` -> opens impact confirmation dialog if time/venue changed with `joined > 1`).
6. **Secondary Actions:** `DestructiveButton` (`"Cancel plan"` -> opens mandatory Cancellation Reason Bottom Sheet: *Weather, Personal emergency, Low turnout, Venue unavailable* + optional attendee note + `< 4h` late-cancel reliability warning if `joined >= 2`).
7. **Components:** `TopAppHeader`, form controls, Impact `ConfirmDialog`, Cancel Reason `BottomSheet`, `PrimaryButton`, `DestructiveButton`.
8. **Typography:** `headline-sm` header, `warning` notice `body-sm`, danger section `title-sm` `#BA1A1A`.
9. **Colors:** Safe edits neutral; warning banner `#FEF3C7`; Cancel sheet `#FFDAD6` header icon + `#BA1A1A` `"Confirm cancellation"`.
10. **Spacing:** `16dp` margins, `24dp` buffer above Danger Zone to avoid mis-taps.
11. **Navigation:** Save/Cancel navigates cleanly back to updated `SCR-ACT-01`.
12. **Loading / Error / Disabled:** Capacity stepper `-` locks cleanly at `currentJoinedCount` (`"6 joined — cannot reduce lower"`). Offline disables Save & Cancel with `OfflineStatusBanner`.
13. **Accessibility:** Destructive Cancel action separated by generous spacing and explicit confirmation modal (`"Confirm cancellation for 5 attendees"`).
14. **Stitch Mapping:** Replaces partial `change_meeting_point` (`Edit/Cancel full host workflow` is a **Missing Screen Design** documented in Section 21).

---

### 12.4 People, Connections & Messaging Screens (`SCR-PPL-01..02`, `SCR-MSG-01..03`)

#### `SCR-PPL-01` — Public Member Profile
1. **Purpose:** Showcase activity-anchored friendship profile (Interests, Shared Plans, Neighborhood approx) without dating signals or PII exposure.
2. **Layout:** Clean `#F6FAFE` header with centered profile card (`96dp` Avatar, Name, Verified Email tick, `"Baner, Pune"`) -> overlapping white info blocks (`Shared Interests`, `Mutual Activities`, `Bio`, `Communities`) -> sticky bottom Connection Bar (`Connect / Accept / Message`).
3. **Header:** Back arrow, `"Member profile"`, top-right `... Menu` (`Report User`, `Block User`; omitted when viewing Own Public Preview).
4. **Main Content:** Trust counters row (`Attended`, `Hosted`, `Mutual Plans` — **hide star ratings & phone/email/DOB completely**), Bio paragraph, **Shared Interests** highlighted in `#8EE0FD` / `#00647B` pills (`"3 interests in common"`), other interests in neutral `#F0F4F8`, `Mutual Activities` list (`"Sunrise Breathwork · 28 Nov"`), and joined Communities.
   - **Privacy-Limited View:** If viewer has zero shared plan/community AND target hid public visibility in Settings -> shows Avatar initials + Display Name + `"Limited profile — connect after sharing a Pune plan"`.
   - **Blocked View:** Entire screen swaps cleanly to generic `"User Unavailable"` `EmptyState` (`user_unavailable`).
5. **Primary Action:**
   - Not Connected (with shared activity/community): `PrimaryButton` (`"Connect"` -> optional short intro note dialog -> switches to `"Request sent"`).
   - Incoming Request: Split `Decline` (`SecondaryButton`) + `Accept connection` (`PrimaryButton`).
   - Accepted Connection: `PrimaryButton` (`"Message"` -> `SCR-MSG-02`).
   - Self Preview: `SecondaryButton` (`"Back to Edit"`).
6. **Secondary Actions:** Overflow -> `Remove Connection` (`ConfirmDialog`), `Block User` (`ConfirmDialog`), `Report User` (`SCR-SAF-05`).
7. **Components:** `TopAppHeader`, `Avatar`, stat tiles, highlighted `FilterChip`, `PersonRow`/`ActivityCard` compact mutual strip, `PrimaryButton`, `ConfirmDialog`.
8. **Typography:** Name `headline-md`; Mutual badges `mono-sm` counts; Bio `body-md`; Shared chip `label-md`.
9. **Colors:** Shared interest highlight `#8EE0FD` / `#00647B`; Blocked view uses neutral `#F6FAFE` / `#434655`.
10. **Spacing:** `16dp` margins, `16dp` card spacing, `96dp` bottom bar clearance.
11. **Navigation:** Pushed from `SCR-ACT-01`, `SCR-ACT-02`, `SCR-ACT-04`, `SCR-COM-02`, or `SCR-PPL-02`.
12. **Loading / Empty:** Profile skeleton header + chips; `"0 mutual plans"` hidden nicely if viewer came via Community.
13. **Error / Disabled:** `403/404` renders calm `"User Unavailable"` card; `Connect` disabled with cooldown toast if previously declined recently.
14. **Accessibility:** Overflow menu announces `"Safety options: Report or Block <Name>"`; mutual badges grouped clearly.
15. **Stitch Mapping:** Merges `person_profile`, `connection_profile`, `shared_interests`, `mutual_activities`, `profile_preview`, `user_unavailable`.

#### `SCR-PPL-02` — Connections & Requests
1. **Purpose:** Manage accepted friends, incoming connection requests (`Accept / Decline` without shaming sender), and outgoing pending requests.
2. **Layout:** Sticky white bar -> 3 `SegmentedTabPills` (`Connections | Received (2) | Sent`) -> search bar (`Connections` tab) -> `FlatList` of `PersonRow` cards.
3. **Header:** Back (`SCR-PRO-01`), `"Connections"`, badge showing received requests count.
4. **Main Content:**
   - **Connections:** Local search bar + alphabetical/recent list showing Avatar, Name, Neighborhood, `"2 mutual plans"`, and `Message` pill icon (`SCR-MSG-02`).
   - **Received:** Request card showing context caption (`"Met at Badminton Doubles"`), optional note, `Decline` (silent removal) + `Accept` (`PrimaryButton`).
   - **Sent:** Pending requests list with `"Withdraw"` secondary link (`ConfirmDialog` skipped, instant toast undo).
5. **Primary Action:** `Accept` on Received; tap row -> `SCR-PPL-01` or `Message` -> `SCR-MSG-02`.
6. **Secondary Actions:** `Remove connection` inside `...` menu (`ConfirmDialog` warning 1:1 DM locks cleanly).
7. **Components:** `TopAppHeader`, `SegmentedTabPills`, `SearchBar`, `PersonRow`, `EmptyState`.
8. **Typography:** `headline-sm` title; names `title-sm`; context `"Met at..."` `label-sm` `#00677F`.
9. **Colors:** Pure `#FFFFFF` background, `#F0F4F8` person cards (`radius: 20dp`), `#1D4ED8` Accept button.
10. **Spacing:** `16dp` margins, `10dp` vertical row gap.
11. **Navigation:** Opens from `SCR-PRO-01` stat tile or `SCR-NOT-01` Connection Request ping.
12. **Loading / Empty / Error / Disabled:** Skeleton rows; Empty Connections state suggests `"Join a Pune activity to meet people who share your hobbies"` (`Explore` CTA); Accept disabled during mutation spinner.
13. **Accessibility:** Tabs expose `tab` role with counts (`"Received, 2 pending requests"`).
14. **Stitch Mapping:** Consolidates `connections_list`, `connection_requests`, `connection_request_received`, `connection_request_sent`, `remove_connection`.

#### `SCR-MSG-01` — Inbox *(Tab 4 Canonical Hub)*
1. **Purpose:** Central coordination inbox separating **Activity Group Chats (`Plan Groups`)** and **1:1 Connection Chats (`Direct`)**.
2. **Layout:** Sticky white bar -> SearchBar -> filter pill strip (`All (4) | Plan Groups | Direct`) -> thread list -> New 1:1 Message FAB/icon -> persistent `BottomTabBar`.
3. **Header:** `TopAppHeader` (`"Inbox"` — fixing Stitch `"Messages"` title alignment to PRD Tab 4 `Inbox`), top-right compose icon (`edit_square` -> `SCR-MSG-03` New 1:1 DM) + Bell shortcut optional (keep compose primary!).
4. **Main Content:** `ThreadRow` cards (`radius: 20dp`, `bg: #F0F4F8`, `1px` `#C4C5D7`): `48dp` Avatar (circle for 1:1 / rounded-`14dp` category photo or icon for Plan Group), Thread Title, subtitle (`"Today · Koregaon Park"` subtle tag on group rows OR latest snippet), `mono-sm` timestamp (`9:15 AM`), `#1D4ED8` circular `20dp` unread counter pill, muted speaker-off icon when muted.
5. **Primary Action:** Tap thread -> `SCR-MSG-02`.
6. **Secondary Actions:** Filter pills (`All | Plan Groups | Direct`), long-press/swipe option `Mute`, compose button (`SCR-MSG-03`).
7. **Components:** `TopAppHeader`, `SearchBar`, `SegmentedTabPills`, `ThreadRow` cards, `EmptyState`, `OfflineStatusBanner`, `BottomTabBar`.
8. **Typography:** `headline-sm` header, `title-sm` thread title (`#171C1F`, fontWeight `700` if unread!), `body-sm` snippet, `mono-sm` timestamp.
9. **Colors:** Active pill `#1D4ED8` / `#FFFFFF`; Unread pill `#1D4ED8` / `#FFFFFF`; Muted icon `#434655`.
10. **Spacing:** `16dp` margins, `10dp` row gap, `96dp` bottom clearance.
11. **Navigation:** Tab 4 persistent root; tapping thread pushes `SCR-MSG-02` hiding bottom tab bar.
12. **Loading / Empty:** 5 thread skeletons; Empty Inbox shows friendly chat illustration + `"Your plans and friends appear here"` + `Explore Pune plans`.
13. **Error / Disabled:** Network failure keeps cached recent threads visible with top `OfflineStatusBanner`.
14. **Accessibility:** Thread row reads `"Sunrise Breathwork Group, 2 unread messages, Aarav says Meet at bamboo gate at 6:25 AM, 9:15 AM"`.
15. **Stitch Mapping:** `messages/code.html` *(Standardized Tab 4 = `Inbox`, excluded Phase 2 `message_request` inbox & Community Group Chats)*.

#### `SCR-MSG-02` — Chat Room *(Adaptive Activity Group & 1:1 Direct)*
1. **Purpose:** Fast, plain-text logistics coordination (`<= 1,000` chars) with resilient delivery states and safety protections.
2. **Layout:** Sticky chat header -> conditional Pinned Activity Banner OR `"Blocked User in Group"` Safety Banner -> inverted scrolling message `FlatList` -> bottom composer (`TextInput` + circular Cobalt `Send`).
3. **Header:** Back (`SCR-MSG-01`), Room Title + Subtitle (`"Activity Chat · 6 joined"` in `#00677F` OR `"Connected · Mutual: Badminton"`), right `group` icon (`SCR-ACT-02` for Group Chat) + `... Menu` (`Mute`, `Report Conversation`, `Block User` for 1:1).
4. **Main Content:**
   - **Pinned Meetup Context Bar (Activity Group only):** `#8EE0FD` rounded-`20dp` strip with `push_pin` icon (`"Meetup: Vaishali Main Gate · Sun 9:30 AM"` -> `SCR-ACT-03` or `SCR-ACT-01`).
   - **System Events:** Centered compact `#EAEEF2` pill (`"Priya joined"`, `"Host changed meetup point"`).
   - **Bubbles:** Incoming (`max-width: 82%`, `28dp` avatar on group chats + `#0037B0` sender label, `#F0F4F8` fill, `radius: 18dp`, sharp `6dp` bottom-left corner); Outgoing (`max-width: 82%`, `#1D4ED8` fill, `#FFFFFF` text, `radius: 18dp`, sharp `6dp` bottom-right corner). Below last outgoing message: tiny `Sending...`, `Sent`, `Delivered`, or **`#BA1A1A` `! Failed — Tap to retry`**.
   - **Blocked-in-Group-Chat Banner *(New MVP Safety Design)*:** If a mutually blocked participant shares the group plan, render top compact `#FEF3C7` banner (`"A member you blocked is in this plan — their messages are hidden"`) and collapse their bubbles cleanly into tap-ignored placeholders (`"Message from blocked user hidden"`).
   - **Composer:** `#F0F4F8` pill input (`placeholder: "Coordinate meetup details..."`), **NO photo/media attachment icon in MVP** (`[Phase 2]`), `36dp` Cobalt Send button (`48dp` hitSlop).
   - **Locked/Archived State:** Replaces composer cleanly (`"This activity was cancelled — chat archived"` or `"Messaging locked"` if blocked).
5. **Primary Action:** Type message + Send (`clientMessageId` optimistic send).
6. **Secondary Actions:** Tap Pinned Meetup Bar, Mute (`8h | 1w | Forever` modal), Retry Failed Message, Block/Report in overflow.
7. **Components:** `TopAppHeader`, Pinned Meetup Banner, System Message Pill, Incoming/Outgoing Bubbles, `KeyboardAvoidingView`, Composer Pill, `OfflineStatusBanner`.
8. **Typography:** Header `title-md`; Sender name `label-sm`; Bubble text `body-md`; Timestamp divider `mono-sm` `#434655`.
9. **Colors:** Outgoing `#1D4ED8` / `#FFFFFF`; Incoming `#F0F4F8` / `#171C1F`; Failed icon/text `#BA1A1A`; Pinned `#8EE0FD` / `#00647B`.
10. **Spacing:** `16dp` margins (fixing Stitch `px-5` drift), `8dp` intra-sender gap, `14dp` cross-sender gap.
11. **Navigation:** Hides bottom tabs; Socket.IO joins `conv:{id}` cleanly and syncs catch-up messages on reconnect.
12. **Loading:** Reverse skeleton message blocks + Pinned Bar shimmer.
13. **Empty:** `"Say hello! Use this chat to share what landmark you're waiting near"` (`chat_empty_state`).
14. **Error:** Preserves unsent/failed text inside bubble with `! Failed — Tap to retry`; offline shows persistent `"Offline — messages will fail until reconnected"`.
15. **Disabled:** Send icon disables (`#E4E9ED` / `#747686`) when whitespace-only or archived/blocked.
16. **Accessibility:** New incoming socket messages politely announced when screen focused; failed state reads `"Failed to send, double tap to retry"`.
17. **Stitch Mapping:** Consolidates `activity_chat`, `activity_chat_preview`, `group_chat`, `individual_chat`, `chat_room`, `mute_conversation`, `message_failed`, `chat_empty_state` + **New Blocked-in-Group Banner**.

#### `SCR-MSG-03` — New Direct Message
1. **Purpose:** Select an accepted mutual Connection to initiate or jump to a 1:1 thread cleanly without cold-DMing strangers.
2. **Layout:** Sticky modal header -> SearchBar -> alphabetical `PersonRow` list of Connections.
3. **Header:** Close `×` (`SCR-MSG-01`), Title `"New message"`.
4. **Main Content:** Search Connections input + info caption (`"Direct messages unlock after connecting through an activity"`), selectable Connection rows.
5. **Primary Action:** Tap Connection -> opens `SCR-MSG-02` (1:1).
6. **Secondary Actions:** Clear search.
7. **Components:** `TopAppHeader`, `SearchBar`, `PersonRow`, `EmptyState`.
8. **Typography / Colors / Spacing:** Same `#FFFFFF` + `#F0F4F8` row pattern (`16dp` margins).
9. **Navigation:** Modal push from `SCR-MSG-01`; replaces self with `SCR-MSG-02` on tap so Back from chat returns to `SCR-MSG-01`.
10. **Loading / Empty / Error / Disabled:** Empty state (`"No connections yet — join a Pune plan to build your circle"`, CTA `"Explore plans"`).
11. **Accessibility:** Informative rule caption exposed upfront explaining Connection-only DM policy.
12. **Stitch Mapping:** Combines `new_message` + `new_chat_select_person`.

---

### 12.5 Communities & Notifications Screens (`SCR-COM-01..02`, `SCR-NOT-01..02`)

#### `SCR-COM-01` — Communities Directory
1. **Purpose:** Help newcomers browse and join curated/seed Pune hobby communities (`KP Morning Runners`, `Pune Board Gamers`, `Yoga Pune`).
2. **Layout:** Illustrated Communities Hero (`208dp` scrimmed) -> overlapping white sheet (`-mt-20dp`, `radius-t-2xl: 28dp`) holding SearchBar, 4-col Category Row, and `All Communities` / `My Communities` vertical list. **No BottomTabBar (pushed route) OR contextual return to Home/Explore/Profile** — wait: per `APP_FLOW.md` Section 2.1, Communities is NOT a primary bottom tab; render crisp Back header cleanly with **bottom tabs hidden**!
3. **Header:** Top row inside hero: Back circle button (`<-`) + `"Communities"` pill (`headline-lg` in hero lower edge), Bell shortcut right. **Remove Stitch `+ Create Community` header button in MVP `[Phase 2]`.**
4. **Main Content:** SearchBar (`"Search Pune communities..."`), 4-col category icons (`All`, `Sports`, `Outdoors`, `Learning`, expandable `More`), Segmented pill `Explore Seed | My Communities`, vertical list of `CommunityCard` items (`56×56dp` thumb, Name, `Members · Open`, `Category · Area`, `Join` / `Joined` pill).
5. **Primary Action:** Tap `CommunityCard` -> `SCR-COM-02`; tap `Join` pill on card for 1-tap instant subscribe.
6. **Secondary Actions:** Filter category, toggle `My Communities`.
7. **Components:** `TopAppHeader (IllustratedHero with Back)`, `SearchBar`, 4-col Categories, `CommunityCard`, `EmptyState`.
8. **Typography:** `headline-lg` hero, `headline-sm` list title, `title-md` cards, `body-sm` member counts.
9. **Colors:** Teal hero `#00677F` + scrim; white sheet; card `#F0F4F8`; `Join` button `#1D4ED8` / `#FFFFFF`; `Joined` pill `#8EE0FD` / `#00647B`.
10. **Spacing:** `16dp` margins, `20dp` section breaks, `12dp` card gap.
11. **Navigation:** Pushed from Home Communities strip, Explore banner, or Profile `My Communities`.
12. **Loading / Empty / Error / Disabled:** Card skeletons; empty search offers `"Reset category"` (`No self-serve Create CTA in MVP`).
13. **Accessibility:** `Join` button explicitly reads `"Join Koregaon Park Runners community"`.
14. **Stitch Mapping:** `communities` + `my_communities` + `community_empty_state` *(Fixed: removed wrong bottom tab bar / `Groups` tab, hid `+` Phase 2 Create button)*.

#### `SCR-COM-02` — Community Detail *(New MVP Landing Layout + Linked Plans & Members)*
1. **Purpose:** Give members a clean overview of a seed community's identity, rules, roster, and upcoming **Linked Activities**.
2. **Layout:** Teal/Illustrated hero cover (`200dp`) -> overlapping white sheet (`-mt-24dp`) -> sticky `Join Community` / `Joined` action bar (or inline top action) + 3 clean interior tabs (`Plans | Members | Rules`).
3. **Header:** Back circle left; overflow `... Menu` (`Report Community`, `Leave Community` if joined) right.
4. **Main Content:** Category pill, Community Name (`headline-lg`), `"Koregaon Park · 142 members"` (`mono-sm`), Organizer/Admin mini row, Join/Notification bell toggle (`"Notify me of new plans"`), and tabbed panels:
   - **`Plans` Tab:** Linked `ActivityCard` list (`Tap -> SCR-ACT-01`). (Seed Admins also see deep-link into Create Pre-linked Plan.)
   - **`Members` Tab:** Scrollable `PersonRow` directory (`Admin` badge, `Tap -> SCR-PPL-01`).
   - **`Rules` Tab:** Numbered Community Guidelines cards (`#F0F4F8`, clear check icons).
   *(Hide Stitch Phase 2 `Posts` & `Community Chat` tabs in MVP!)*
5. **Primary Action:** `PrimaryButton` (`"Join community"` -> switches to `#8EE0FD` `"Joined · Alerts On"`).
6. **Secondary Actions:** Switch `Plans / Members / Rules`, `Leave community` (`ConfirmDialog`), `Report community` (`SCR-SAF-05`).
7. **Components:** `IllustratedHero`, `SegmentedTabPills`, `ActivityCard`, `PersonRow`, Rule cards, `ConfirmDialog`.
8. **Typography:** `headline-lg` name, `body-md` bio/rules, `mono-sm` member count, `title-md` linked plans.
9. **Colors:** White sheet `#FFFFFF`, `#8EE0FD` active membership pill, `#F0F4F8` rule boxes.
10. **Spacing:** `16dp` margins, `16dp` tab panels, `12dp` list gaps.
11. **Navigation:** Pushed from `SCR-COM-01` or `SCR-HOME-01`.
12. **Loading / Empty / Error / Disabled:** Empty `Plans` tab shows `"No upcoming community plans yet — check back for Saturday sessions!"`.
13. **Accessibility:** Interior tabs use `tab` + `selected` roles cleanly.
14. **Stitch Mapping:** **No direct single MVP landing screen in Stitch** *(Combines partial elements of `community_activities`, `community_members`, `community_rules`, `join_community`; fixes misnamed `community_preview` create step)*.

> **`[Phase 2 Reference Brief]` Deferred Community & People Screens *(Not in MVP Scope)*:**
> - **`SCR-COM-03` — Community Creation Wizard `[Phase 2]`:** Follows the same 3-step `WizardStepBar` choreography as `SCR-CRT-01..03` (`Details + Cover -> Category & Pune Area -> Community Rules & Privacy [Open / Approval] -> Preview using Stitch community_preview`), publishing `#1D4ED8` primary CTA (`+ Create Community` unlocked from `SCR-COM-01`).
> - **`SCR-COM-04` — Community Discussion (Posts & Group Chat) `[Phase 2]`:** Adds 4th & 5th tabs (`Feed`, `Chat`) to `SCR-COM-02` reusing `#F0F4F8` card surfaces (`20dp` radius) for organizer/member text updates + Activity Link embeds, and reusing `SCR-MSG-02` plain-text chat mechanics with Moderator Pin/Delete controls (`community_posts`, `community_chat`).
> - **`SCR-PPL-03` — Standalone People Search & Suggested People `[Phase 2]`:** Tab/toggle inside Explore (`Suggested | People Search`) filtering Pune users strictly by **shared hobbies, neighborhood, and mutual plans**—never swipe stacks or dating/appearance filters (`people_search`, `suggested_people`).

#### `SCR-NOT-01` — Notifications Centre
1. **Purpose:** Aggregate join approvals/requests, schedule changes, cancellations, reminders, and connection pings cleanly.
2. **Layout:** Sticky white bar -> 4 scrollable filter pills (`All | Activities | Requests | Communities`) -> `"Mark all read"` utility link + grouped feed (`Today`, `Earlier`).
3. **Header:** Back (`SCR-HOME-01`), `"Notifications"`, top-right `settings` gear (`SCR-SET-02`).
4. **Main Content:** Notification rows (`padding: 14dp 16dp`, `radius: 20dp`): unread rows use crisp `#F0F4F8` fill + `8dp` left `#1D4ED8` dot + `1px` `#C4C5D7`; read rows sit cleanly on `#FFFFFF` with subtle bottom hairline. Left `40dp` category circle icon (`event`, `person_add`, `chat_bubble`, `groups`), bold summary text (`body-md`), `mono-sm` relative timestamp (`2h ago`). **Remove Stitch wrong `BottomTabBar` (`Groups`) — notification centre pushes cleanly without bottom tabs.**
5. **Primary Action:** Tap notification -> routes via `APP_FLOW` Transition Table (`SCR-ACT-01`, `SCR-ACT-02`, `SCR-NOT-02`, `SCR-MSG-02`, `SCR-PPL-02`).
6. **Secondary Actions:** `Mark all read`, Filter tabs, `Settings`.
7. **Components:** `TopAppHeader`, `FilterChip`, Notification Row Cards, `EmptyState`.
8. **Typography:** `headline-sm` title; bold actor/event spans in `title-sm`; timestamps `mono-sm`.
9. **Colors:** Unread highlight tint `#F0F4F8` + `#1D4ED8` indicator dot; cancelled/urgent alert icon `#BA1A1A`.
10. **Spacing:** `16dp` margins, `8dp` gap between unread cards.
11. **Navigation:** Pushed from Home/Explore Bell; tapping stale/deleted target shows calm fallback toast/sheet instead of broken spinner.
12. **Loading / Empty / Error / Disabled:** 5 row skeletons; Empty state matches Stitch `notifications/code.html` (`"You're all caught up!"` + `"Browse Pune plans"`).
13. **Accessibility:** Unread dot supplemented with explicit screen-reader state `"Unread: ..."` (color-independent).
14. **Stitch Mapping:** `notifications`, `notification_detail`, `notification_empty_state`, `join_*_notification`, `connection_request_notification`, `community_notification` *(Removed wrong bottom nav bar)*.

#### `SCR-NOT-02` — Activity Reminder Detail (`T-24h / T-2h`)
1. **Purpose:** Pre-meetup readiness sheet confirming exact time, unlocked meeting gate, and fast `Directions / Chat / Leave early` tools.
2. **Layout:** Sticky header -> calm `#8EE0FD` countdown hero banner (`"Starts in 2 hours · 6:30 AM"`) -> Venue & Exact Gate card -> Checklist summary + stacked action footer.
3. **Header:** Back (`SCR-NOT-01` or Home), `"Upcoming reminder"`.
4. **Main Content:** Reminder countdown badge (`mono-sm`), Activity title, Venue + Exact Meetup Instructions (`#F0F4F8` card), 3-bullet `"Before you head out"` quick reminder, `"Open Activity Chat"` row, and quiet `"Can't make it? Leave early to free your spot"` link. **Remove Stitch Phase 2 4-digit check-in code `#EXT-4821`.**
5. **Primary Action:** `PrimaryButton` (`"Get directions"` -> `SCR-ACT-03`).
6. **Secondary Actions:** `SecondaryButton` (`"Open Activity Chat"` -> `SCR-MSG-02`), `"View plan detail"` (`SCR-ACT-01`), `"Leave plan"` (`ConfirmDialog`).
7. **Components:** `TopAppHeader`, countdown banner, gate box, `PrimaryButton`, `SecondaryButton`, `ConfirmDialog`.
8. **Typography:** Countdown `headline-md` `Sora` / `Space Mono`; Gate details `body-md`.
9. **Colors:** Countdown hero `#8EE0FD` / `#00647B`; Leave action `#BA1A1A` text link.
10. **Spacing:** `16dp` margins, `16dp` section blocks.
11. **Navigation:** Deep-linked from `T-24h` / `T-2h` Push or `SCR-NOT-01`.
12. **Loading / Empty / Error:** If activity was cancelled concurrently, redirects seamlessly or shows `Cancelled` fallback banner.
13. **Disabled:** `Leave` warns if `< 2 hours` before start per reliability policy.
14. **Accessibility:** Announces exact local IST meetup time and gate landmark clearly upfront.
15. **Stitch Mapping:** Combines `activity_reminder_details` + `reminder_detail` *(Stripped Phase 2 `#EXT-4821` check-in code box)*.

---

### 12.6 Profile, Settings & Safety Screens (`SCR-PRO-01..03`, `SCR-SET-01..04`, `SCR-SAF-01..06`)

#### `SCR-PRO-01` — My Profile Hub *(Tab 5)*
1. **Purpose:** Personal social command center housing identity, progressive profile completion, My Activities, Saved, Connections, Communities, Safety, and Settings.
2. **Layout:** `profile/code.html` exact choreography: Illustrated Sky Header (`160dp` scrimmed) -> overlapping white sheet (`-mt-24dp`) with overlapping centered `80dp` Avatar (`-mt-48dp`) -> Stats grid -> Action buttons -> Quick Shortcuts -> `My Activities` preview -> `BottomTabBar`.
3. **Header:** Brand pill left (`EXTROLY`), `Settings` circle icon right (`SCR-SET-01`).
4. **Main Content:** `80dp` Avatar (`28dp` Cobalt camera badge bottom-right), Display Name + `"Pune · Baner"`, **3-col Stats Grid (`Activities | Communities | Connections` tapping to `SCR-PRO-02`, `SCR-COM-01 (Mine)`, `SCR-PPL-02`)**, `"Edit profile"` `SecondaryButton` (`SCR-PRO-03`), conditional `Profile Completion` card (`40% -> 100%` `#00677F` bar if incomplete), **2 Quick Tiles (`Saved Plans -> SCR-SAV-01` & `Safety Centre -> SCR-SAF-01`)**, and embedded `My activities` segmented switcher preview (`Upcoming | Created | Past` + `See all -> SCR-PRO-02`).
5. **Primary Action:** Tap Stats / `My Activities` / `Edit Profile` / `Safety Centre`.
6. **Secondary Actions:** Quick edit photo badge, open Settings gear.
7. **Components:** `IllustratedHero`, `Avatar (editable)`, 3-col Stat Tiles, Progress Bar Card, Quick Shortcut Rows, `SegmentedTabPills`, `ActivityCard` compact row, `BottomTabBar`.
8. **Typography:** Name `headline-md`; Stat numbers `headline-sm` `Sora` tabular `#0037B0`; Labels `label-sm`.
9. **Colors:** Teal sky header `#00677F`, `#FFFFFF` sheet, `#F0F4F8` cards, `#00677F` completion fill.
10. **Spacing:** `16dp` margins, `20dp` block gaps, `96dp` bottom clearance.
11. **Navigation:** Top-level Tab 5 *(Fixed Stitch wrong Tab 4 `Groups` -> canonical **`Inbox`**)*.
12. **Loading / Empty:** Skeleton header + stats; empty Upcoming shows prompt icon + `"No upcoming plans yet"` + `"Explore Pune plans"`.
13. **Error / Disabled:** Offline serves cached own profile & activities read-only; photo upload disables when offline.
14. **Accessibility:** Stats tiles grouped as single buttons (`"Activities, 3 total, double tap to view"`).
15. **Stitch Mapping:** `profile/code.html` *(Added Saved & Safety quick links + fixed Tab 4 to `Inbox`)*.

#### `SCR-PRO-02` — My Activities *(Tabbed Hub)*
1. **Purpose:** Manage all upcoming commitments, hosted plans (with pending request badges), and completed/cancelled history.
2. **Layout:** Sticky white bar -> 3 `SegmentedTabPills` (`Upcoming | Created | Past`) -> `FlatList` of `ActivityCard` items (`Organizer Dashboard` variant under `Created`).
3. **Header:** Back (`SCR-PRO-01`), `"My activities"`.
4. **Main Content:**
   - **Upcoming:** Joined + pending request plans (`"Request Pending"` teal pill or `"Going"` green pill).
   - **Created:** Hosted plans featuring `"2 pending requests"` alert badge (`OrganizerCard` variant) + quick `Manage` tap (`SCR-ACT-02`).
   - **Past:** Completed/Cancelled plans (`"Cancelled"` or `"Completed"` status pill + `"Give private feedback"` prompt if eligible; **no star rating chip**).
5. **Primary Action:** Tap card -> `SCR-ACT-01`; tap pending badge on Created -> `SCR-ACT-02`.
6. **Secondary Actions:** Quick `Chat` pill shortcut on active Upcoming/Created cards.
7. **Components:** `TopAppHeader`, `SegmentedTabPills`, `ActivityCard` (Default & Organizer variants), `EmptyState`.
8. **Typography / Colors:** Same token system; pending alert pill uses `#1D4ED8` / `#FFFFFF` or `#8EE0FD` / `#00647B`.
9. **Spacing:** `16dp` margins, `12dp` card gap.
10. **Navigation:** Pushed from `SCR-PRO-01` or post-publish `"Done"`.
11. **Loading / Empty:** Distinct empty states per tab (e.g., `Created` empty CTA `"Host your first Pune plan"` -> `SCR-CRT-01`).
12. **Error / Disabled:** Cached read-only list offline.
13. **Accessibility:** Badges announce pending request count (`"Coffee & Sketching, 2 pending join requests"`).
14. **Stitch Mapping:** Merges `my_activities`, `activities_i_created`, `activities_i_joined`, `past_activities`.

#### `SCR-PRO-03` — Edit Profile & Preferences
1. **Purpose:** Update avatar, bio, interests (`>= 3`), home neighborhood/radius, and optional social/availability preferences + live public preview.
2. **Layout:** Sticky bar -> scrollable `#FFFFFF` grouped form sections -> fixed `"Save profile"` footer.
3. **Header:** Back (discard confirm if dirty), `"Edit profile"`, top-right `"Preview"` text button (`SCR-PPL-01` self preview).
4. **Main Content:** Editable `96dp` Avatar (EXIF-stripped R2 upload), Display Name, Bio (`<= 180` chars), Interests selector pill count (`>= 3`), Home Neighborhood + Radius picker, Optional Group Size & Availability slots (`2–4`, `Weekday evenings`, etc.).
5. **Primary Action:** `PrimaryButton` (`"Save changes"`).
6. **Secondary Actions:** `"Preview public card"`, `"Change photo"`.
7. **Components:** `TopAppHeader`, `Avatar (editable)`, `ImagePickerCropModal`, `TextInputField`, `FilterChip`, `PrimaryButton`.
8. **Typography / Colors:** Matching `SCR-ONB-01..04` form tokens (`#F0F4F8` inputs, `#1D4ED8` save).
9. **Spacing:** `16dp` margins, `20dp` group separation.
10. **Navigation:** Saves & pops to `SCR-PRO-01` with confirmation `ToastBanner`.
11. **Loading / Empty / Error / Disabled:** `Save` disabled if no dirty edits, Display Name `< 2`, or Interests `< 3`.
12. **Accessibility:** `"Preview"` header button clearly labeled `"Preview how other Pune members see your profile"`.
13. **Stitch Mapping:** Consolidates `edit_profile`, `edit_bio`, `edit_interests`, `edit_activity_preferences`, `edit_availability`, `edit_location_preferences`, `change_profile_photo`, `profile_completion`.

#### `SCR-SET-01` — Settings Home
1. **Purpose:** Clean grouped navigation hub for privacy, notifications, account security, legal info, support, logout, and DPDP deletion.
2. **Layout:** `#F6FAFE` background -> grouped pure `#FFFFFF` rounded-`20dp` list cards (`1px` `#C4C5D7` hairlines dividing rows).
3. **Header:** Back (`SCR-PRO-01`), `"Settings"`.
4. **Main Content:** Group 1 (*Preferences*): `Notifications` (`SCR-SET-02`), `Location & Privacy` (`SCR-SET-03`). Group 2 (*Account Security*): Read-only Verified Email badge, `Change Password` (`change_password` modal/push). Group 3 (*Safety & Support*): `Safety Centre` (`SCR-SAF-01`), `Community Guidelines`, `Help / FAQ / Contact Support`, `Terms & Privacy Policy`. Bottom Group 4: `Logout` (`ConfirmDialog` -> `SCR-AUTH-02`) & subtle `Delete Account` (`#BA1A1A` -> `SCR-SET-04`).
   *(Exclude Phase 2 `Appearance`, `Active Sessions`, `Verification` Aadhaar rows in MVP.)*
5. **Primary Action:** Navigate sub-screens cleanly.
6. **Secondary Actions:** `Logout` modal confirm.
7. **Components:** `TopAppHeader`, Grouped Card List Rows (`56dp` min height, leading `20dp` icon tile `#F0F4F8` + title + trailing `chevron_right`), `ConfirmDialog`.
8. **Typography:** Section labels `label-md` uppercase `#434655`; Row titles `title-sm`; Delete link `title-sm` `#BA1A1A`.
9. **Colors:** `#F6FAFE` background, `#FFFFFF` grouped containers, `#F0F4F8` icon wells.
10. **Spacing:** `16dp` margins, `20dp` between grouped cards.
11. **Navigation:** Pushed from `SCR-PRO-01` gear icon.
12. **Loading / Empty / Error:** Local navigation list (`>= 56dp` row height). Even if `logout` API fails offline, local SecureStore + Query cache always wipe cleanly!
13. **Disabled:** `Change Password` shows offline notice if disconnected.
14. **Accessibility:** Each row carries single combined role `button` + chevron hidden (`aria-hidden`).
15. **Stitch Mapping:** Consolidates `settings_home`, `account_settings`, `security_settings`, `logout_confirmation`, `help_centre`, `faq`, `contact_support`.

#### `SCR-SET-02` — Notification Settings
1. **Purpose:** Unified per-category Push & Email toggles plus quiet-hours guard (`11:00 PM – 7:00 AM`).
2. **Layout:** `#F6FAFE` background -> optional OS Push Disabled warning banner -> grouped white `#FFFFFF` toggle cards.
3. **Header:** Back (`SCR-SET-01` / `SCR-NOT-01`), `"Notifications"`.
4. **Main Content:** If OS push disabled, `#FEF3C7` callout with `"Enable in Phone Settings"` link; toggles for `Activity Reminders (24h & 2h)`, `Join Requests & Approvals`, `Chat Messages`, `Connection Requests`, `Joined Community Plans`, and `Quiet Hours (11 PM – 7 AM non-urgent mute)` switch. Separate `Email Alerts` group (*Important cancellations & weekly summary*).
5. **Primary Action:** Toggle native Switch (`optimistic PATCH /notifications/preferences`).
6. **Secondary Actions:** Open OS app notification settings.
7. **Components:** `TopAppHeader`, Warning Banner, Switch Row Cards (`56dp` height, `#1D4ED8` active track).
8. **Typography / Colors:** `title-sm` switch label + `body-sm` explanation `#434655`.
9. **Spacing:** `16dp` margins, `16dp` section cards.
10. **Navigation:** Pops back preserving persisted switches.
11. **Loading / Empty / Error / Disabled:** Skeleton switches; toggle rollback + `"Couldn't save"` toast on API fail.
12. **Accessibility:** Switches use `accessibilityRole="switch"` bound directly to row label.
13. **Stitch Mapping:** Unifies `notification_preferences` + `notification_settings` + `email_preferences`.

#### `SCR-SET-03` — Location & Privacy Settings
1. **Purpose:** Empower users over discoverability, OS GPS fallback, and blocked accounts in one calm privacy screen.
2. **Layout:** `#F6FAFE` background -> clear DPDP `"Your Privacy Baseline"` info box -> grouped white `#FFFFFF` control cards.
3. **Header:** Back (`SCR-SET-01` / `SCR-SAF-01`), `"Location & Privacy"`.
4. **Main Content:** Active Home Neighborhood & Radius row (`Tap -> SCR-EXP-03`), Foreground OS Location Status row (`Granted` vs `Off — Using manual area`, `Enable via Pre-Prompt` or `OS Settings`), explicit static lock indicator (`"Background GPS: Always Off in MVP"`), `Profile Visibility` toggle (`Visible to logged-in Pune members` vs `Shared plan co-participants only`), `Blocked Users` navigation row (`SCR-SAF-04`), and `Privacy Policy` link.
5. **Primary Action:** Toggle profile visibility or adjust neighborhood/location permission.
6. **Secondary Actions:** Open `Blocked Users` (`SCR-SAF-04`).
7. **Components:** `TopAppHeader`, Trust Info Card (`#8EE0FD`), Grouped Switch & Nav Rows.
8. **Typography / Colors:** Trust card `#8EE0FD` / `#00647B`; clear status chips.
9. **Spacing:** `16dp` margins, `16dp` card spacing.
10. **Navigation:** Pushed from Settings or Safety Centre.
11. **Loading / Empty / Error / Disabled:** Optimistic toggle with rollback on failure.
12. **Accessibility:** Background-off badge read explicitly so privacy guarantees are transparent.
13. **Stitch Mapping:** Merges `location_privacy`, `privacy_settings`, `profile_visibility`, `safety_settings`.

#### `SCR-SET-04` — Delete Account Flow *(DPDP Act & App Store Compliant)*
1. **Purpose:** Complete self-serve Right-to-Erasure account deletion warning about upcoming plan cancellations and requiring password confirmation.
2. **Layout:** Clean `#FFFFFF` two-step flow -> Step 1 Warning & Optional Reason -> Step 2 Re-enter Password + Confirm Erasure CTA.
3. **Header:** Back (`SCR-SET-01`), `"Delete account"`.
4. **Main Content:** Step 1: `#FFDAD6` warning card showing dynamic impact (`"Cancels X upcoming hosted plans, leaves Y joined activities, removes connections, anonymizes profile immediately, and permanently purges email/DOB/bio after 14 days"`), optional reason checklist (*Taking a break, Not finding relevant plans, Privacy concerns, Other*). Step 2: Re-enter current Password `TextInputField` + explicit acknowledgment.
5. **Primary Action:** Step 1 `"Continue"` (`SecondaryButton` outline) -> Step 2 `"Permanently delete account"` (`DestructiveButton` `#BA1A1A`).
6. **Secondary Actions:** Prominent `"Keep my account"` button cancelling safely back to Settings.
7. **Components:** `TopAppHeader`, `#FFDAD6` Warning Banner, Radio list, Password `TextInputField`, `DestructiveButton`.
8. **Typography:** `headline-md` title, `body-md` impact warning `#93000A`, `label-lg` destructive CTA.
9. **Colors:** Error surface `#FFDAD6` + `#93000A` text; solid `#BA1A1A` confirmation button.
10. **Spacing:** `16dp` margins, `20dp` block gaps.
11. **Navigation:** Success clears tokens, wipes SecureStore/Query cache, and resets stack to `SCR-AUTH-02` with calm `"Account deletion scheduled"` toast.
12. **Loading / Empty / Error / Disabled:** Wrong password keeps Step 2 open with `#BA1A1A` inline error; button disabled until password non-empty; offline shows `"Internet required to delete account"`.
13. **Accessibility:** Impact bullet points grouped sequentially above final destructive trigger.
14. **Stitch Mapping:** Consolidates `delete_account` + `delete_confirmation`.

#### `SCR-SAF-01` — Safety Centre
1. **Purpose:** Central offline meetup safety portal housing emergency dialers, Meet Safely guide, reporting shortcuts, moderation status, and privacy controls.
2. **Layout:** `safety_centre/code.html` exact hierarchy: Sticky white bar -> Ocean Teal Hero Trust Card -> Red Emergency Banner -> Before You Meet card group -> Report & Moderation card group.
3. **Header:** Back, `"Safety Centre"`, right `tune` button (`SCR-SET-03`).
4. **Main Content:** Hero Trust Card (`#8EE0FD` fill, `verified_user` icon, `"Verified Email"` status badge — **remove Stitch `"ID Verified"` Aadhaar implication!**), Red Emergency Banner (`#FFDAD6`, `emergency` icon -> `SCR-SAF-03`), Group 1 (`Meet Safely Guide -> SCR-SAF-02`, `Pre-Join Checklist`), Group 2 (`Report a serious incident -> SCR-SAF-05`, `Report member or activity -> SCR-SAF-05`, `Moderation status -> SCR-SAF-06`, `Blocked users -> SCR-SAF-04`). **Remove Stitch `user_verification` Aadhaar link in MVP.**
5. **Primary Action:** Open Emergency Helplines (`SCR-SAF-03`) or Report Incident (`SCR-SAF-05`).
6. **Secondary Actions:** Read Guides, view Moderation Status, manage Blocked Users.
7. **Components:** `TopAppHeader`, Trust Hero Card (`radius: 28dp`), Emergency Alert Card, Grouped Nav Cards.
8. **Typography:** Hero `headline-md`; Banner `title-sm`; Rows `title-sm` / `body-sm`.
9. **Colors:** `#F6FAFE` backdrop, `#8EE0FD` Trust Hero (`#00647B`), `#FFDAD6` Emergency (`#93000A` / `#BA1A1A` icon circle), `#FFFFFF` row groups.
10. **Spacing:** `16dp` margins, `24dp` between card groups.
11. **Navigation:** Accessible in `<= 2` taps from Profile, Settings, Activity Detail menu.
12. **Loading / Empty / Error / Disabled:** Instant local shell (active report badge loads asynchronously without blocking guides or helplines!).
13. **Accessibility:** Emergency banner reads `"Need immediate help? Open Pune & India emergency helplines"`.
14. **Stitch Mapping:** `safety_centre/code.html` *(Removed Aadhaar `user_verification` row & changed badge `"ID Verified"` -> `"Email Verified"`)*.

#### `SCR-SAF-02` — Meet Safely Guide
1. **Purpose:** Provide practical 4-rule India-first offline meetup guidance both proactively on first 3 joins (`SafetyChecklistSheet`) and anytime in Safety Centre.
2. **Layout:** Sticky bar -> 4 numbered numbered-circle rule cards on `#FFFFFF` / `#F0F4F8` -> bottom Helpline quick link + `"Got it"` CTA.
3. **Header:** Back (`SCR-SAF-01`), `"Meet Safely Guide"`.
4. **Main Content:** 4 crisp illustrated/icon cards: *(1) Meet only at busy public Pune spots, (2) Share venue details with a friend or family member outside Extroly, (3) Keep coordination inside Extroly Activity Chat, (4) Arrange your own commute*. Plus subtle link to `SCR-SAF-03` (`112 / 1091`).
5. **Primary Action:** `"Got it"` (or `"Got it, confirm spot"` when shown as `SafetyChecklistSheet` pre-join modal).
6. **Secondary Actions:** `"View Emergency Helplines"` (`SCR-SAF-03`).
7. **Components:** `TopAppHeader`, Numbered Rule Cards (`36dp` Cobalt circle `1–4`), `PrimaryButton`.
8. **Typography:** Rule titles `title-md`; body `body-md` `#434655`.
9. **Colors:** Clean `#F6FAFE` background, `#FFFFFF` cards, `#1D4ED8` rule badge circles.
10. **Spacing:** `16dp` margins, `12dp` rule card gaps.
11. **Navigation:** Standalone guide or pre-join sheet (`lifetime_joins < 3`).
12. **Loading / Empty / Error / Disabled:** Bundled static text (works 100% offline!).
13. **Accessibility:** Each numbered rule reads smoothly as ordered list items `1 of 4`..`4 of 4`.
14. **Stitch Mapping:** Combines `meet_safely_guide` + `safety_tips_before_joining` *(Stripped Phase 2 check-in codes)*.

#### `SCR-SAF-03` — Emergency Information
1. **Purpose:** Instant 2-tap native phone dialing for official Indian & Pune emergency services during offline emergencies.
2. **Layout:** Sticky bar -> prominent national `112` red emergency card -> 3 individual Pune/India helpline rows (`tel:` deep links) -> post-incident safety reporting footer.
3. **Header:** Back (`SCR-SAF-01` / `SCR-ACT-01`), `"Emergency help"`.
4. **Main Content:** Calm prominent card explaining direct device call launch:
   - **`112`** — Pan-India All-in-One Emergency (Police / Fire / Ambulance)
   - **`100`** — Pune City Police Control Room
   - **`1091`** — Women's Helpline (24/7 Maharashtra / Pune)
   - **`108`** — Emergency Ambulance & Medical
   Each row (`min-height: 68dp`, `radius: 20dp`) displays `Space Mono 700` number + description + `#BA1A1A` circular `"Call"` button (`48×48dp`). Bottom card links `"Report an offline incident to Extroly Safety"` (`SCR-SAF-05`).
5. **Primary Action:** Tap any helpline row/`Call` icon -> triggers OS `Linking.openURL('tel:...')`.
6. **Secondary Actions:** `"Report serious incident"` (`SCR-SAF-05`).
7. **Components:** `TopAppHeader`, Dialer Row Cards, `SecondaryButton`.
8. **Typography:** Numbers in `headline-md` `Space Mono 700`; Service names `title-sm`; Note `body-sm`.
9. **Colors:** Top urgent card `#FFDAD6` / `#93000A`; Call circle buttons `#BA1A1A` / `#FFFFFF`.
10. **Spacing:** `16dp` margins, `12dp` vertical gap.
11. **Navigation:** Accessible anywhere within 2 taps (`Safety Centre` / `Activity Detail ... Menu`); strictly bundled locally (**works 100% offline**!).
12. **Loading / Empty / Disabled:** Always instant local; tablets without cellular telephony show number cleanly to dial from phone.
13. **Accessibility:** Each card announces `"Call Pune Women's Helpline 1091, opens device phone dialer"`.
14. **Stitch Mapping:** `emergency_information/code.html` *(Standardized exact Indian helplines `112, 100, 1091, 108`)*.

#### `SCR-SAF-04` — Blocked Users
1. **Purpose:** Let users audit and intentionally unblock previously isolated accounts without automatically restoring old Connections.
2. **Layout:** Sticky bar -> informational banner (`"Blocked users cannot see your plans, profile, or message you"`) -> list of blocked accounts with `Unblock` button.
3. **Header:** Back (`SCR-SAF-01` / `SCR-SET-03`), `"Blocked users"`.
4. **Main Content:** Minimalist rows (`Avatar initial`, Display Name, blocked date in `mono-sm`, right `"Unblock"` `SecondaryButton`).
5. **Primary Action:** `Unblock` -> opens `ConfirmDialog` (`"Unblock <Name>? Previous connections aren't restored automatically"`).
6. **Secondary Actions:** None.
7. **Components:** `TopAppHeader`, Info Strip, `PersonRow` minimal variant, `ConfirmDialog`, `EmptyState`.
8. **Typography / Colors:** Neutral `#FFFFFF` / `#F0F4F8`; `"Unblock"` uses clean `outline` border rather than red.
9. **Spacing:** `16dp` margins, `12dp` row spacing.
10. **Navigation:** Pushed from `SCR-SAF-01` or `SCR-SET-03`.
11. **Loading / Empty / Error / Disabled:** Skeleton rows; Empty state `"You haven't blocked anyone"`. API error triggers toast & keeps row.
12. **Accessibility:** `"Unblock Aarav Kulkarni"` button clear per row.
13. **Stitch Mapping:** `blocked_users/code.html` *(Omitted unnecessary separate `blocked_user_profile`)*.

#### `SCR-SAF-05` — Unified Report & Confirmation
1. **Purpose:** Single cohesive 2-step reporting flow protecting members across Users, Activities, Chat Messages, and Communities.
2. **Layout:** Sticky modal header -> Step 1 Structured Reasons -> Step 2 Context Details + Optional `"Also block this user"` switch + Submit -> Step 3 Confirmation screen.
3. **Header:** Close `×`, Title `"Report <Activity | Member | Message | Community>"`.
4. **Main Content:**
   - **Step 1:** Structured Radio Rows (*Harassment or Unwanted Flirting, Unsafe Venue / Private Residence, Fake Profile / Scam, Commercial Spam, Inappropriate Message, No-Show / Misleading Plan, Suspected Underage `<18`, Offline Physical Safety Incident*).
   - **Step 2:** Snapshot summary card (`"Reporting: Coffee & Sketching"`), multiline optional details (`<= 500` chars), toggle `"Also block this user & hide them from me"` (default `ON` for harassment/safety targets), `Submit report` CTA.
   - **Step 3 (Confirmation):** Teal check icon, `"Report submitted — thank you"`, explains immediate local hide + P0/P1 moderation review, `"Track in Moderation Status"` (`SCR-SAF-06`) + `"Done"` button.
5. **Primary Action:** `"Next"` -> `"Submit report"` -> `"Done"`.
6. **Secondary Actions:** `Emergency help (112 / 1091)` shortcut if `Offline Incident` reason chosen!
7. **Components:** `TopAppHeader`, Radio List Cards (`>= 52dp`), `TextInputField`, `Switch`, `PrimaryButton`, Confirmation view.
8. **Typography:** `headline-md` prompts, `title-sm` reasons, `body-sm` confidentiality guarantee (`"The reported person won't see your name"`).
9. **Colors:** `#FFFFFF` sheet, `#BA1A1A` Submit for high-severity P0 or `#1D4ED8` standard report; `#8EE0FD` confirmation card.
10. **Spacing:** `16dp` margins, `12dp` radio spacing.
11. **Navigation:** Triggered from any `... -> Report`; returns cleanly to parent feed after auto-hiding reported item.
12. **Loading / Empty / Error / Disabled:** Next disabled until 1 reason selected; Submit preserves notes on retry; offline warns `"Internet needed to deliver safety report"`.
13. **Accessibility:** Radio reasons expose `accessibilityRole="radio"`; Step 3 announces `"Report received and item hidden from your feed"`.
14. **Stitch Mapping:** Consolidates all 9 Stitch report screens (`report_activity`, `report_community`, `report_conversation`, `report_details`, `report_host`, `report_reason`, `report_submitted`, `report_user`, `incident_report`).

#### `SCR-SAF-06` — Moderation & Report Status
1. **Purpose:** Give reporters transparent closure on reports submitted without exposing private disciplinary actions against peers.
2. **Layout:** Sticky bar -> `FlatList` of submitted report status cards.
3. **Header:** Back (`SCR-SAF-01`), `"Moderation status"`.
4. **Main Content:** Cards (`radius: 20dp`, `bg: #F0F4F8`): Reported Target summary (`"Activity · Coffee & Sketching"`), Reason pill, Submitted Date (`mono-sm`), Status Pill (`Submitted / Under Review` in `#8EE0FD`, `Reviewed — Action Taken` in `#DCFCE7` / `#0F5323`, `Closed — No Violation Found` in `#EAEEF2`), and calm explanatory resolution blurb.
5. **Primary Action:** View detail status or `Done`.
6. **Secondary Actions:** Tap `"Contact Safety Support"` for unresolved urgent concerns.
7. **Components:** `TopAppHeader`, Status Cards, `PillBadge`, `EmptyState`.
8. **Typography:** Target `title-sm`, Reason `body-sm`, Dates `mono-sm`.
9. **Colors:** Semantic neutral/success/teal status badges (`>= 4.5:1` AA contrast).
10. **Spacing:** `16dp` margins, `12dp` card gaps.
11. **Navigation:** Pushed from `SCR-SAF-01` or `SCR-SAF-05` Confirmation.
12. **Loading / Empty / Error / Disabled:** Skeleton cards; Empty state `"No reports submitted — help keep Pune safe by flagging issues from any plan or chat"`.
13. **Accessibility:** Each status card reads status + target + timestamp together cleanly.
14. **Stitch Mapping:** `moderation_status/code.html`.

---

## 13. Activity Card System

EXTROLY renders activity previews using one parameterized `<ActivityCard />` design system component with **five distinct layout/density variants**. Every variant obeys the **Maximum 4 Data-Point Rule** *(1. Title, 2. Schedule & Neighborhood/Venue Area, 3. Host Name + Informational Cost, 4. Spot Ratio / Status)* so cards scan cleanly in `< 3 seconds` on mobile screens.

### 13.1 Variant Matrix

| Card Variant | Where Rendered | Layout & Image Spec | Shown Fields (Strict Budget) | Privacy & Action Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **1. `HomeFeedRow`** *(Canonical `card-interactive`)* | `SCR-HOME-01` (*Plans Near You*, *Recommended*, *Nearby*) | Full-width horizontal row (`min-height: 88dp`, `radius: 20dp`, `bg: #F0F4F8`, `1px` `#C4C5D7`, `padding: 12dp`). Left `64×64dp` (`radius: 14dp`) photo/illustration; center vertical stack; right `44×44dp` circular Spot Ring (`border: 2dp`). | • **Title:** `title-md` (`1` line truncate, max `2`)<br>• **When/Where:** `Neighborhood · 6:30 AM` (`body-sm`)<br>• **Trust/Cost:** Verified dot + `Aarav M. · Free` (`label-sm`)<br>• **Spots:** `6/10` (`mono-sm`) inside ring (`#BA1A1A`/`#A73400` if `1 spot left`) | Optional small Bookmark icon top-right on Today cards; tapping anywhere opens `SCR-ACT-01`. Exact gate address **never** shown. |
| **2. `ExploreResultCard`** | `SCR-EXP-01` List results & `SCR-COM-02` Linked Plans | Horizontal card (`bg: #F0F4F8` on `#FFFFFF` canvas, `padding: 14dp`, `radius: 20dp`) adding optional subtle **1-pill comfort/status tag** + explicit rounded distance (`~1.4 km`) + `Bookmark` icon button (`36dp` visual / `48dp` hitSlop). | Same core 4 points **plus**:<br>• Category pill OR *Open / Approval* micro-badge (`<= 2` pills total)<br>• Rounded distance (`~1.4 km` in `mono-sm`) | Bookmark triggers optimistic Save toggle; Full plans show dimmed `#E4E9ED` `"Full"` badge inside Spot Ring (`6/6`). |
| **3. `MapPreviewCard`** *(Compact Floating Sheet)* | `SCR-EXP-02` bottom sheet above `BottomTabBar` | `radius: 20–28dp`, `bg: #FFFFFF` (high contrast over map canvas), `1px` `#C4C5D7`, Level 2 soft shadow, `padding: 16dp`. Top: `64–72dp` square thumb + Schedule badge (`#8EE0FD`) + Distance (`1.2 km` `mono-sm`) + Title + Venue Area (`Vaishali Café, FC Road`). Bottom divider: Host + `6/10 going` left, `"View plan"` Primary pill CTA (`#1D4ED8`) right. | • Schedule chip (`Sat, 7:30 AM`)<br>• Title & Venue Name + Neighborhood<br>• Distance (`~1.2 km`)<br>• Host First Name & Spot Count + Primary CTA | **Privacy Rule Check (Correcting Stitch `map_activity_preview`):** Omit locked `"Meeting point"` link and external `"Directions"` button unless viewer already has Confirmed status! |
| **4. `SavedBookmarkCard`** | `SCR-SAV-01` & `SCR-PRO-02` (*Upcoming / Past*) | Identical footprint to `ExploreResultCard` (`bg: #FFFFFF` on `#F6FAFE`), swapping Spot Ring or augmenting bottom strip with **Viewer Status Pill** (`"Going"`, `"Request Pending"`, `"Host Cancelled"`, `"Ended"`) and active `#0037B0` filled Bookmark toggle. | • Core 4 points<br>• Viewer/Lifecycle State badge (`#DCFCE7` Going, `#8EE0FD` Pending, `#FFDAD6` Cancelled, `#EAEEF2` Ended)<br>• Bookmark Unsave button | If `Completed` & eligible for feedback -> reveals subtle secondary pill `"Share feedback"` (`SCR-ACT-04`). |
| **5. `OrganizerDashboardCard`** | `SCR-PRO-02` (*Created Tab*) | `radius: 20dp`, `bg: #FFFFFF`, `border: 1px` (`#1D4ED8` accent hairline if pending requests `> 0`), `padding: 14dp`. Includes bottom Host Toolbar strip (`border-t: #C4C5D7`, `paddingTop: 10dp`). | • Title, Schedule, Venue, `6/10 going` (`mono-sm`)<br>• Highlighted Cobalt pill: **`"2 pending requests"`**<br>• Quick inline CTAs: `Review Requests` (`SCR-ACT-02`) & `Chat` (`SCR-MSG-02`) | Tapping card body opens Host View of `SCR-ACT-01`; `Review Requests` jumps straight to Request Queue (`SCR-ACT-02`). |

### 13.2 Anti-Clutter Guardrails Across All Variants
1. **No Star Ratings on Cards in MVP:** Never render `4.9★` on any card or host row (deferred to `[Phase 2]`/`[Phase 3]`). Render `"Email verified"` + `"Hosted N plans"` only on `SCR-ACT-01` detail, never squeezing review text onto feed cards.
2. **No Attendee Avatar Stacks on Dense List Cards:** Save the overlapping `AvatarStack` (`SR / KS / RD +3`) for `SCR-ACT-01` Activity Detail hero so feed rows remain fast, calm, and legible.
3. **Currency Formatting:** Render free plans as `"Free"` (`#0037B0`); shared venue costs render strictly with `Est.` clarity (`"Est. ₹200 split"`), avoiding commercial storefront price tags.

---

## 14. Map UX

> **Core Differentiator (`EXTROLY Map`):** Spatial discovery inspired by Snap Map's tactile city pulse—anchored strictly to **public Pune venues and real-world plans**, completely isolating personal user location data.

### 14.1 Visual Map Canvas & Controls (`SCR-EXP-02`)
- **Custom Mapbox Style Alignment:** Mute map base geometry using soft Ice Blue water/parks (`#E0E1F4` / `#EAEEF2`), crisp `#FFFFFF` primary arterial roads (e.g., *FC Road, Baner Road, Koregaon Park Lanes*), `#F6FAFE` land canvas, and subdued muted neighborhood typography (`#434655`) so colorful Activity Pins immediately pop visually without map label noise.
- **Floating Top Control Stack (`top: insets.top + 12dp`, `16dp` margins):**
  1. **Row 1:** Pill SearchBar (`300ms` debounce, `"Search Koregaon Park, Baner..."`) paired cleanly on the right with `List | Map` segmented pill toggle (`bg: #FFFFFF`, active `Map` pill `#1D4ED8`).
  2. **Row 2:** Horizontally scrollable Quick Filter Chips (`Filters (N)` with tune icon opening `FilterBottomSheet`, plus `All`, `Wellness`, `Cafes`, `Sports`, `Outdoors`). Selected chip fills `#1D4ED8` / `#FFFFFF`; unselected fills `#FFFFFF` + `1px` `#C4C5D7` + Level 2 floating shadow.
- **Contextual Pan Pill (`Search this area`):**
  - Appears centered `12dp` below Row 2 **only** when the user pans `> 1.5 km` or zooms substantially (`delta > 0.02` lat/lng) away from the last fetched viewport bounds.
  - Pill fill `#FFFFFF`, `1px` `#1D4ED8` border, `#0037B0` `refresh` icon + `"Search this area"` (`label-md`), transitioning into inline spinner while `GET /discovery/map` runs.
- **Right Floating Utility Stack:** Positioned cleanly above `MapPreviewCard` (or `BottomTabBar`): `40×40dp` (`48dp` hitSlop) circular `my_location` (`Near me`) white button + optional `tune` Filters shortcut if chip row scrolled.

### 14.2 Markers, Clusters & Selected Pin Choreography
- **Individual Activity Marker Pill (`Unselected`):** Full pill (`height: 30dp`, `padding: 0 10dp`, `radius-full`, `#FFFFFF` fill, `1px` `#C4C5D7`, subtle Level 2 shadow) containing `15dp` category icon (`#0037B0` or `#00677F`) + concise `mono-sm` / `label-md` snippet (`Free · KP`, `₹150 · Baner`) with subtle downward `6dp` rotated square pointer tip. Shows a tiny warm `#A73400` urgency dot if `<= 2 spots left` or starting today (`Today`).
- **Selected Pin State:** Immediately scales up `1.1×` (`100ms` ease-out), switches fill to solid Cobalt **`#1D4ED8`** (`#FFFFFF` icon & label, `2dp` `#FFFFFF` halo border), lifts `z-index` above overlapping neighbors, and slides `MapPreviewCard` into view (`220ms` decelerate).
- **Cluster Bubbles (Mapbox Native Supercluster):**
  - Circular pill badge (`36–44dp` diameter proportional to density) rendered in Cobalt `#1D4ED8` (`<= 9` plans) or deep Primary `#0037B0` (`10+` plans) with `2dp` `#FFFFFF` crisp outer ring and centered `#FFFFFF` `Space Mono 700` count (`5`, `14`).
  - **Cluster Tap:** Below `clusterMaxZoom`, smoothly animates camera (`easeTo`, `300ms`) zooming to cluster expansion bounds; at max zoom where pins share identical cafe/park coordinates, opens a `50%`-height **Cluster List Bottom Sheet** listing those overlapping plans so none stay unreachable!

### 14.3 Privacy Separation & Permission States
- **MVP Public-Pin-Only Invariant:** **Zero personal user dots, friend avatars, live directional cones, or ambient heat-trails** appear anywhere on `SCR-EXP-02`. Every marker denotes an approved public venue polygon/point (`lat/lng`). Exact micro-gate coordinates remain omitted from public preview cards until confirmed join.
- **Permission-Denied Graceful Fallback:** Never repeatedly modal-nag on opening Map. If OS GPS is off/denied, center camera seamlessly on the user's selected Pune neighborhood polygon (`Koregaon Park: 18.5362° N, 73.8940° E`, etc.) and reserve OS location pre-prompt solely for deliberate `"Near me"` taps.
- **Phase 3 Opt-In Friend Sharing Visual Language *(Deferred — Architecture-Ready Only)*:**
  - When Phase 3 launches mutual-friend live sharing (`SCR-MAP-02`), personal friend indicators MUST remain visually distinct from venue pins: circular **`36dp` soft teal (`#8EE0FD`) ring with tiny avatar + ticking timer halo** (`"Sharing 45m left"`), paired cleanly with a persistent top-right **Ghost Mode pill switch (`visibility_off` `#00677F`)** that immediately clears the user's state with toast `"Ghost Mode On — You are hidden"`.
- **Map Loading, Empty & Tile Error:**
  - *Initial / Viewport Fetch:* Non-blocking floating top pill `"Updating Pune pins..."` (`#2C3134` inverse pill) keeping old pins visible until replaced.
  - *Empty Viewport:* Compact bottom floating card `"No upcoming plans in this area"` + `Zoom out to all Pune` (`SecondaryButton`) + `Create plan here` (`PrimaryButton`).
  - *Tile/API Failure:* Centered translucent recovery card `"Map couldn't load — Switch to List View"` (`SCR-EXP-01`) ensuring discovery is never blocked.

---

## 15. Illustration and Iconography

### 15.1 Icon System (`Material Symbols Outlined` — Apache 2.0)
- **Primary Icon Library:** Standardize 100% across iOS & Android on **`Material Symbols Outlined`** (verified present across `313/315` Stitch screens; licensed under **Apache License 2.0**—free commercial & mobile app embedding without attribution mandate).
- **Bundle Method for Mobile:** Export crisp SVG subsets or bundle the variable/static `MaterialSymbolsOutlined.ttf` icon glyph font (keeping app binary compact by subsetting only used glyphs or using `react-native-svg` vector components mapped through a central `<AppIcon name="..." size={20} filled />` wrapper).
- **Strict Sizing & Stroke Discipline:**
  - Always align icon scale cleanly to 5 fixed tiers: **`15dp`** (inline metadata / chip icon), **`18dp`** (standard button / card meta icon), **`20dp`** (top bar Back / Settings / list icon), **`22–24dp`** (bottom navigation tabs / category grid), **`30dp`** (EmptyState circle badge).
  - **Filled vs Outlined Rule:** Active bottom nav icons (`Home`, `Explore`, `Inbox`, `Profile`), `"Verified Email"` trust ticks (`verified`), active Bookmark toggles, and Safety Shields use `FILL = 1`; inactive/structural controls use `FILL = 0`, stroke weight `400`–`500`.

### 15.2 Illustration Style, Assets & Licensing Rules
- **Visual Style:** Flat-editorial warm architectural + lifestyle scenes inspired by Pune neighborhoods (banyan trees at Koregaon Park, specialty coffee tables, outdoor running paths, board game setups) tinted harmoniously using Cobalt `#1D4ED8`, Ocean Teal `#00677F`, Soft Sky `#8EE0FD`, and warm Terracotta `#A73400` accents. Zero messy 3D Pixar gradients or glossy stock clip-art.
- **Mandatory Placeholder Audit & Asset Replacement Rule:**
  > **CRITICAL ASSET NOTICE:** All `<img>` hero banners and avatars inside the Stitch HTML prototypes currently point to **external `https://lh3.googleusercontent.com/aida/...` preview URLs** generated during prototyping. React Native implementation **MUST NOT** hotlink those external URLs! Instead:
  > 1. Commission/author lightweight bundled `.webp` / vector `.svg` artwork locally inside `assets/illustrations/` covering:
  >    - `WelcomeSlides (×3)` (`activity-first`, `local-circle`, `safe-public`)
  >    - `HomeHeroPune` (Pune skyline/park/cafe banner) & `CommunitiesHero` & `ProfileSkyHero`
  >    - `CategoryDefaultCovers (×8)` (*Sports, Cafes, Outdoors, Wellness, Board Games, Art/Creative, Books/Film, Tech/Social*) so peer plans without uploaded photos automatically look cohesive!
  >    - `EmptyStates (×4)` (*Empty Search, Empty Inbox, Empty Saved/Plans, Offline State*)
  > 2. User avatars and custom host activity covers load cleanly from **Cloudflare R2** (`expo-image` cached, client-cropped, EXIF-stripped), falling back cleanly on failure to `#E0E1F4` initials circles (users) or bundled category illustration (activities).

### 15.3 Avatar Treatment
- Circular `radius-full` (`50%`) strictly—never rounded squares for human avatars (`Activity Cover` thumbs use `14dp` `radius-md` so users visually distinguish **People = Circle** vs **Plans/Communities = Rounded Square**!).
- Avatar Stacks overlap horizontally by **`-8dp`** with **`2dp` `#FFFFFF` crisp cutout border** preventing visual collision (`max 3 avatars + "+N" Cobalt circle`).

---

## 16. Motion and Interaction

### 16.1 Reference Timing Tokens (Verified Against `extroly_design_system.md`)

| Motion Token | Duration | Easing Curve (RN Reanimated / Animated) | Exact Component Trigger |
| :--- | :---: | :--- | :--- |
| **`state-change`** | **`100ms`** | `Easing.out(Easing.ease)` | Chip toggles (`All -> Sports`), button press scale (`0.98`), favorite/bookmark pop (`1.15 -> 1.0`), input focus border tint, active map pin selection (`1.0 -> 1.1`) |
| **`surface-enter`** | **`220ms`** | `Easing.bezier(0.2, 0.0, 0.0, 1.0)` *(Decelerate)* | BottomSheet slide-up (`FilterSheet`, `MapPreviewCard`, `SafetyChecklist`), modal dialog fade+scale (`0.95 -> 1.0`), Toast entry, Screen horizontal stack push |
| **`surface-exit`** | **`150ms`** | `Easing.bezier(0.3, 0.0, 1.0, 1.0)` *(Accelerate)* | BottomSheet dismiss slide-down, Dialog close, Toast fade-out, keyboard dismiss transition |

### 16.2 Pattern-Specific Interaction Rules
1. **Navigation:** Standard native horizontal slide (`~250ms` OS stack feel) for pushed detail routes; instant zero-jank crossfade (`<= 100ms`) between Bottom Tabs so primary tabs feel snappy like native OS tabs; bottom-up modal sheet slide (`220ms`) when tapping Tab 3 `Create (+)`.
2. **Cards & Buttons:** Subtle tactile opacity/surface step (`#F0F4F8` -> `#E0E1F4`) + micro `scale(0.985)` press response (`100ms`); immediate haptic micro-tap (`expo-haptics` Light Impact) reserved sparingly for **Tab 3 `+` Create**, **Join Plan Success**, **Chat Send**, and **Approve Request**.
3. **Loading & Pull-to-Refresh:** Native `RefreshControl` tinted `#1D4ED8` on Ice Blue/White backgrounds; Skeleton loaders gently pulse opacity `0.55 <-> 1.0` over `1200ms` sine curve (`opacity` and `transform` ONLY — zero layout property animations ensuring 60 FPS on Hermes/UI thread!).
4. **Map Markers:** Selecting an Activity Pin animates scale `1.0 -> 1.08` (`100ms`) while camera smoothly pans (`300ms`) so pin sits comfortably centered above the newly entered `MapPreviewCard` (`220ms`).
5. **Reduced Motion Compliance (`prefers-reduced-motion`):** Poll `AccessibilityInfo.isReduceMotionEnabled()` on boot and listener changes. When enabled: disable splash pulse ring animation, replace slide/spring transitions with instant (`0ms` or `50ms` opacity-only) swaps, freeze shimmer skeletons at solid `#E4E9ED`, and jump map camera instantly without swoop animation.

---

## 17. Responsive Behavior

### 17.1 Reference Canvas & Width Fluidity (`390 × 844` Baseline)
Treat **`390 × 844` dp** strictly as the proportional design benchmark—never hardcode pixel widths (`width: 358` or Stitch `min-h-[884px]`):

| Viewport Breakpoint | Target Devices | Adaptation Rules |
| :--- | :--- | :--- |
| **Compact (`320–359dp` width)** | Compact Android (`Redmi / Galaxy compact`), iPhone SE | Category grid maintains 4 cols scaling circle down smoothly from `56dp` to `48dp`; segmented tabs use compact `10–12dp` horizontal padding preventing label wrap (`"Plan Groups"` fits cleanly at `fontSize: 12`); `ActivityCard` Spot Ring shrinks smoothly from `44dp` to `40dp` preserving `Space Mono` legibility. |
| **Standard (`360–430dp` width)** | Primary Pune audience (`390×844` Android mid-range / iPhone) | Exact canonical sizing: `16dp` margins, `56dp` category icons, `64×64dp` card thumbnails, `44dp` Spot Ring. |
| **Large / Foldable / Tablet (`>= 600dp` width)** | Foldables unfolded, iPads, Galaxy Tabs | Center primary single-column forms & detail sheets within `maxWidth: 520dp` (`alignSelf: 'center'`) over `#F6FAFE` Ice Blue backdrop so line lengths stay comfortable (`<= 70` chars); Explore List switches cleanly to `2`-column grid cards; Map Preview Card anchors compact `380dp` width bottom-left instead of stretching awkwardly edge-to-edge. |

### 17.2 Android vs iOS Platform Mechanics, Safe Areas & Scrolling
- **Safe Area Edges (`react-native-safe-area-context`):**
  - Top illustrated heroes (`Home`, `Profile`, `Activity Detail`, `Communities`) bleed cleanly under the translucent OS status bar (`StatusBar` light/dark style matched to scrim) while top floating controls anchor cleanly at **`insets.top + 12dp`**.
  - Bottom tabs and sticky footers pad **`insets.bottom`** explicitly (`>= 12dp` minimum if `insets.bottom === 0` on 3-button Android nav).
- **Android Hardware Back & Edge Gestures:** Confirm exit on dirty forms (`Create`, `Edit`, `Report`), dismiss open `BottomSheet`s before popping screens, and fall back to `Home` tab before backgrounding from `Explore`/`Inbox`/`Profile`.
- **Keyboard & Dynamic Text Scaling (`OS Accessibility Fonts`):**
  - Wrap scrollable forms in `KeyboardAvoidingView` (`behavior={Platform.OS === 'ios' ? 'padding' : 'height'}`) with `keyboardShouldPersistTaps="handled"` so tapping `Publish` / `Create account` / `Send` never wastes the first tap merely dismissing the keyboard!
  - Support dynamic OS text scaling seamlessly up to **`1.35×` (`allowFontScaling: true`)** across all body prose and lists. Cap `maxFontSizeMultiplier: 1.15` **only** inside fixed-height chrome (`BottomTabBar` labels, circular `44dp` Spot Ring counters, compact Map Pin pills) AND give multi-line titles `flexShrink: 1` so buttons/chips expand cleanly in height rather than clipping text!

---

## 18. Accessibility

Aligned with **WCAG 2.1 Level AA** and Android TalkBack / iOS VoiceOver best practices:

### 18.1 Programmatically Audited Color Contrast Table

| Token Pair | Exact Hex Foreground / Background | Computed Ratio | WCAG Status & Rule |
| :--- | :--- | :---: | :--- |
| `onSurface` on `surfaceContainerLowest` | `#171C1F` on `#FFFFFF` | **17.18 : 1** | **AAA** — Default primary headlines & body |
| `onSurface` on `surface` | `#171C1F` on `#F6FAFE` | **16.38 : 1** | **AAA** — Ice canvas headlines & cards |
| `onSurfaceVariant` on `surface` | `#434655` on `#F6FAFE` | **8.92 : 1** | **AAA** — Subtitles, dates, secondary copy |
| `onSurfaceVariant` on `surfaceContainerLow` | `#434655` on `#F0F4F8` | **8.46 : 1** | **AAA** — Card descriptions & metadata |
| `primary` on `surfaceContainerLowest` | `#0037B0` on `#FFFFFF` | **9.66 : 1** | **AAA** — Links, host text, back badges |
| `primary` on `surfaceContainerLow` | `#0037B0` on `#F0F4F8` | **8.74 : 1** | **AAA** — Host/cost labels on tinted cards |
| `tertiary` on `surfaceContainerLowest` | `#7F2500` on `#FFFFFF` | **9.69 : 1** | **AAA** — Urgency highlights |
| `onErrorContainer` on `errorContainer` | `#93000A` on `#FFDAD6` | **7.24 : 1** | **AAA** — Error banners & Emergency alert |
| `primaryContainer` on `surfaceContainerLowest` | `#1D4ED8` on `#FFFFFF` | **6.70 : 1** | **AA** — Primary button fill (`#FFFFFF` text) & active tabs |
| `secondary` on `surfaceContainerLowest` | `#00677F` on `#FFFFFF` | **6.47 : 1** | **AA** — Teal links & trust icons |
| `error` on `surfaceContainerLowest` | `#BA1A1A` on `#FFFFFF` | **6.46 : 1** | **AA** — Validation & destructive links |
| `onSecondaryContainer` on `secondaryContainer` | `#00647B` on `#8EE0FD` | **4.58 : 1** | **AA** — Selected filter chips & pinned chat bar *(tight margin: keep text `>= 12px` SemiBold)* |
| `onPrimaryContainer` on `primaryContainer` | `#CAD3FF` on `#1D4ED8` | **4.55 : 1** | **AA** — Subtle icon accents only; **use pure `#FFFFFF` for button/pill label copy**! |
| `outline` on `surface` / `surfaceContainerLow` | `#747686` on `#F6FAFE` / `#F0F4F8` | **4.28 : 1 / 4.06 : 1** | **AA-Large ONLY (FAILS normal text `<18px`)** — Restrict `#747686` strictly to icons, borders (`>= 3:1` UI component rule), and disabled states! Never use `#747686` for captions or body copy. |

### 18.2 Touch Targets, Focus, Screen Readers & Color Independence
1. **Touch Targets (`>= 44×44 pt` iOS / `>= 48×48 dp` Android):** All `36×36dp` Stitch header icon buttons (`Back`, `Share`, `Bookmark`, `Settings`, `Send`) and `32×32dp` close (`×`) sheet icons **must apply symmetric `hitSlop` (`6–8dp`)** achieving `>= 48×48dp` interactive hitbox without bloating visual circles! Form rows and list cards maintain minimum `48–56dp` vertical height.
2. **Focus Order & Live Announcements:** Group logical card children into single semantic touch containers (`accessible={true}` on `ActivityCard` with composite label `"Sunrise Breathwork, Saturday 6:30 AM in Koregaon Park, hosted by Aarav M., Free, 6 of 10 spots filled"`, moving trailing Bookmark button into sibling focus order). Screen transitions focus top Screen Header; validation errors announce immediately via `accessibilityLiveRegion="assertive"`.
3. **Color-Independent Indicators:**
   - Unread Inbox/Notification rows pair color dot with bold `title-sm` font weight and explicit `"2 unread"` badge count.
   - `OfflineStatusBanner` pairs yellow tint with `wifi_off` icon + explicit banner copy.
   - Input validation pairs red border with `error` icon + text message directly under the failing field.
   - Activity availability pairs border color with explicit numeric fraction (`6/10` / `Full` / `Cancelled`).

---

## 19. Design Consistency Checklist

Implementers and reviewers must verify every PR and screen against these checks—resolving all verified Stitch inconsistencies cleanly:

| Audit Category | Mandatory Consistency Rule | Verified Stitch Drift Explicitly Corrected Here |
| :--- | :--- | :--- |
| **1. Typography** | Only the 13 verified `Sora` / `Instrument Sans` / `Space Mono` tokens; `tabular-nums` on counts/timers. | Enforced `tabular-nums` + `includeFontPadding: false`; verified `Space Mono` `₹` fallback rule. |
| **2. Color Hierarchy** | Light Mode `#F6FAFE` (`surface`) / `#FFFFFF` (`surfaceContainerLowest`) / `#F0F4F8` (`surfaceContainerLow`); `#434655` for metadata (never `#747686` text). | Corrected `surface` (`#F6FAFE`) vs `surfaceContainerLowest` (`#FFFFFF`) and `surfaceContainer` (`#EAEEF2`) vs `surfaceVariant` (`#E0E1F4`). Added accessible `#146C2E` success & `#9A5000` warning pairs. |
| **3. Spacing & Margins** | Uniform `16dp` (`page-margin`) horizontal padding on ALL primary screens; `96dp` bottom clearance under tab bar. | Corrected Stitch `px-5` (`20dp`) drift seen on `activity_chat`, `sign_up`, and `filter_bottom_sheet` main layouts to standard `16dp`. |
| **4. Navigation Shell** | Canonical 5 tabs everywhere: `Home | Explore | Create (+) | Inbox | Profile`. Bottom bar hidden on child pushes. | Fixed Stitch split where `explore_map`, `communities`, `notifications`, and `profile` put `Groups` in Tab 4 (`communities` and `notifications` shouldn't even carry the root tab bar!). |
| **5. Auth & Setup Alignment** | Email + Password + Email OTP (`18+` DOB); 4-step Onboarding (`1–4 of 4`); zero Aadhaar/PAN collection. | Removed Stitch `sign_up` phone hint & Google button (`[Phase 2]`), removed `user_verification` Aadhaar link in `safety_centre`, renamed `ID Verified` -> `Email Verified`, compressed `"Step X of 9"` -> `"Step X of 4"`. |
| **6. Phase Hygiene** | Zero Phase 2/3 leaks inside MVP components. | Stripped `4.9★` host rating (`activity_detail`), `#EXT-4821` QR code (`activity_reminder_details`), `"Join Waitlist"` CTAs (`activity_full`), chat attachment triggers, and paid `#EXP-9042 ₹` rows (`host_participant_management`). Fixed `preview_activity` `0/6` bug -> `1/6`. |
| **7. Privacy & Map Trust** | Exact gate & directions hidden until Confirmed; zero personal user dots; external placeholders replaced. | Removed unjoined `Meeting point` & `Directions` shortcuts on `map_activity_preview`. Flagged all Stitch `lh3.googleusercontent.com` assets for bundled replacement. |
| **8. Component & Touch Consistency** | `48dp` interactive hit areas via `hitSlop` on `36dp` icons; `20dp` cards, `14dp` inner thumbs, `full` pill buttons/chips. | Mandated `hitSlop` across all `w-9 h-9` (`36dp`) and `w-8 h-8` (`32dp`) HTML icon buttons. |
| **9. Empty, Loading & Error** | Every feed/tab screen defines Skeletons matching geometry, helpful `EmptyState` with recovery CTA, `Retry` error card, and `OfflineStatusBanner`. | Unified 6 duplicate `*_empty_state` Stitch layouts into 1 shared `<EmptyState />` component. |

---

## 20. Reference-to-Screen Mapping

Mapping every canonical MVP screen (`47` screens + `8` shared overlays from `APP_FLOW.md`) and primary deferred exclusion to `docs/design/stitch_application_ui_redesign/`:

| MVP Screen ID | Canonical Screen Name | Primary Stitch Folder Reference(s) | Adaptation Needed Before Coding |
| :--- | :--- | :--- | :--- |
| `SCR-AUTH-01` | Splash & Session Bootstrap | `splash` | Replace SVG pulse timing respect with Reduced Motion listener. |
| `SCR-AUTH-02` | Welcome & Value Slides | `welcome`, `about_extroly`, `onboarding_explore_more`, `onboarding_find_your_people`, `onboarding_make_plans`, `onboarding_join_the_circle` | Compress into 3 swipeable slides inside 1 welcome flow + bundled art. |
| `SCR-AUTH-03` | Sign Up | `sign_up`, `terms_privacy_consent`, `terms_of_service`, `privacy_policy`, `community_guidelines` | Remove phone hint & Google OAuth `[Phase 2]`; add DOB `18+` picker & checkbox; normalize `16dp` padding. |
| `SCR-AUTH-04` | Email OTP Verification | `otp_verification`, `email_verification` | Unify to 6-digit Email OTP (`10m` TTL, `60s` resend); remove SMS/magic-link mix. |
| `SCR-AUTH-05` | Sign In | `sign_in`, `session_expired`, `unauthorized` | Remove Google/Apple login buttons `[Phase 2]`; add expired/suspended inline banner. |
| `SCR-AUTH-06` | Forgot & Reset Password | `forgot_password`, `reset_password`, `password_reset_success` | Streamline into 2-step email OTP + new password + auto-revoke sessions notice. |
| `SCR-AUTH-07` | Under-18 Age Notice | **None (New MVP Design)** | Build crisp DPDP compliance notice card per Section 12.1 & Section 21. |
| `SCR-ONB-01` | Setup Step 1 — Basics & Photo | `setup_about_you`, `setup_add_profile_photo`, `upload_progress` | Combine into Step 1 of 4; EXIF strip before R2 upload; allow skip photo safely. |
| `SCR-ONB-02` | Setup Step 2 — Interests | `setup_choose_your_interests` | Renumber `"Step 2 of 4"`; require `>= 3` pills; omit deep sub-tags `[Phase 2]`. |
| `SCR-ONB-03` | Setup Step 3 — Pune Locality | `setup_location_setup`, `setup_location_permission`, `location_permission` | Combine into Step 3 of 4; trigger educational `PrePermissionModal` before OS GPS. |
| `SCR-ONB-04` | Setup Step 4 — Preview & Finish | `setup_profile_preview`, `setup_profile_completion_success`, `setup_social_preferences`, `setup_availability_preferences` | Compress extra social/availability steps into optional accordion; finish lands on Home. |
| `SCR-HOME-01` | Home Feed | `home` | Standardize Tab 4 = `Inbox`; replace `lh3.googleusercontent.com` hero; drop `Suggested People` `[Phase 2]`. |
| `SCR-EXP-01` | Explore — List & Search | `explore`, `category_landing`, `category_detail`, `recommended_for_you`, `nearby_activities`, `trending_activities`, `today_s_activities`, `tonight_s_activities`, `this_weekend`, `free_activities`, `activity_search_results`, `activity_search_empty_state`, `activity_search_loading_error` | Consolidate 12+ pre-filtered templates into 1 Explore list + presets; unify Tab 4 = `Inbox`. |
| `SCR-EXP-02` | Explore — EXTROLY Map | `explore_map`, `map_activity_preview`, `map_filter`, `location_permission_denied`, `location_unavailable` | Fix Tab 4 (`Groups -> Inbox`); strip unjoined `Meeting point` / `Directions` from Preview Card; add `"Search this area"` pill & Cluster List Sheet. |
| `SCR-EXP-03` | Pune Neighborhood Picker | `search_location`, `choose_city` | Scope localities strictly to Pune beachhead + radius selector. |
| `SCR-SAV-01` | Saved Activities | `saved_activities`, `remove_saved_activity`, `saved_empty_state` | Add Undo toast on remove; reuse `EmptyState`. |
| `SCR-ACT-01` | Activity Detail | `activity_detail`, `activity_rules`, `activity_join_confirmation`, `request_to_join`, `join_success`, `join_failed`, `activity_full`, `activity_updated`, `activity_cancelled`, `cancel_participation` | Strip `4.9★` rating (`activity_detail`), Waitlists (`activity_full`), Check-in QR; implement full 9-state sticky CTA matrix & locked/unlocked Meetup Gate card. |
| `SCR-ACT-02` | Participants & Join Requests | `participant_list`, `participant_profile_preview`, `join_request_notification`, `accept_request`, `reject_request` | **Design new Host Pending Requests Queue tab + Remove Participant modal** (`host_participant_management` excluded due to Phase 3 ticket layout). |
| `SCR-ACT-03` | Directions & Meeting Point | `meeting_point`, `directions`, `location_details` | Gate API & route strictly to Confirmed / Host attendees (`403` otherwise). |
| `SCR-ACT-04` | Activity Completed & Feedback | `activity_completed`, `activity_feedback` | **Add Host Mark-Complete & silent Attendance toggle variant**; strip public 5-star/review widgets `[Phase 2]`. |
| `SCR-CRT-01` | Create Step 1 — Details | `create_step_1_details` *(skip redundant `create_activity`)* | Add default bundled Category Cover auto-selection + Zustand draft sync. |
| `SCR-CRT-02` | Create Step 2 — Schedule & Venue | `create_step_2_schedule` | Add Mapbox mini pin picker + inline residential-keyword warning callout + Exact Gate field. |
| `SCR-CRT-03` | Create Step 3 — Capacity & Cost | `create_step_3_participation` | Add Host-included stepper (`2–30`), informational `"Pay at venue"` text without checkout. |
| `SCR-CRT-04` | Create Preview & Publish | `preview_activity` | **Fix Stitch `0/6 going` bug -> `1/N going`**; handle new-account rate-limit error nicely. |
| `SCR-CRT-05` | Edit / Cancel Activity (Host) | `change_meeting_point` *(partial only)* | **Design full Edit + Impact Confirmation Modal + Mandatory Cancel Reason Sheet.** |
| `SCR-PPL-01` | Public Member Profile | `person_profile`, `connection_profile`, `shared_interests`, `mutual_activities`, `profile_preview`, `user_unavailable` | Remove star ratings & email/DOB; support Privacy-Limited & Blocked (`User Unavailable`) states. |
| `SCR-PPL-02` | Connections & Requests | `connections_list`, `connection_requests`, `connection_request_received`, `connection_request_sent`, `remove_connection` | Unify into 3-tab list (`Connections / Received / Sent`) with silent decline. |
| `SCR-MSG-01` | Inbox | `messages` | Title header `"Inbox"` (Tab 4); remove Phase 2 `message_request` links. |
| `SCR-MSG-02` | Chat Room (Group / 1:1) | `activity_chat`, `activity_chat_preview`, `group_chat`, `group_chat_details`, `group_members`, `group_member_added`, `individual_chat`, `chat_room`, `mute_conversation`, `message_failed`, `chat_empty_state` | Consolidate 5 room templates into 1 component; remove attachment button `[Phase 2]`; standardize `16dp` padding; **add Blocked-in-Group safety banner**. |
| `SCR-MSG-03` | New Direct Message | `new_message`, `new_chat_select_person` | Restrict strictly to accepted Connections in MVP. |
| `SCR-COM-01` | Communities Directory | `communities`, `my_communities`, `community_empty_state` | Remove erroneous bottom Tab Bar (`Groups`) & `+ Create` button `[Phase 2]`; push with Back header. |
| `SCR-COM-02` | Community Detail | `community_activities`, `community_members`, `community_rules`, `join_community`, `leave_community`, `leave_confirmation` | **Design unified Community Detail Landing shell** housing `Plans | Members | Rules`; hide Phase 2 `Posts` & `Chat` tabs. |
| `SCR-NOT-01` | Notifications Centre | `notifications`, `notification_detail`, `notification_empty_state`, `join_approval_notification`, `connection_request_notification`, `community_notification`, `push_permission_explanation` | Remove erroneous bottom Tab Bar (`Groups`); add stale/expired target fallback. |
| `SCR-NOT-02` | Activity Reminder Detail | `activity_reminder_details`, `reminder_detail` | Remove Phase 2 4-digit check-in code `#EXT-4821`! Retain gate instructions, Directions & Chat. |
| `SCR-PRO-01` | My Profile Hub | `profile`, `profile_completion` | Fix Tab 4 (`Groups -> Inbox`); add crisp `Saved` & `Safety Centre` shortcut rows. |
| `SCR-PRO-02` | My Activities | `my_activities`, `activities_i_created`, `activities_i_joined`, `past_activities` | Merge 4 separate HTML screens into 1 clean 3-tab view (`Upcoming / Created / Past`). |
| `SCR-PRO-03` | Edit Profile & Preferences | `edit_profile`, `edit_bio`, `edit_interests`, `edit_activity_preferences`, `edit_availability`, `edit_location_preferences`, `change_profile_photo` | Consolidate into 1 scrollable edit view + `Preview` header action. |
| `SCR-SET-01` | Settings Home | `settings_home`, `account_settings`, `security_settings`, `change_password`, `logout_confirmation`, `help_centre`, `faq`, `contact_support` | Remove Phase 2 `Appearance` & `Active Sessions`; group into 4 calm white cards on `#F6FAFE`. |
| `SCR-SET-02` | Notification Settings | `notification_preferences`, `notification_settings`, `email_preferences` | Unify type + channel toggles + Quiet Hours (`11 PM – 7 AM`) into 1 screen. |
| `SCR-SET-03` | Location & Privacy Settings | `location_privacy`, `privacy_settings`, `profile_visibility`, `safety_settings` | Clearly indicate Background GPS always off in MVP; link `Blocked Users`. |
| `SCR-SET-04` | Delete Account Flow | `delete_account`, `delete_confirmation` | Add dynamic upcoming-cancellation count + password confirm per DPDP & Apple App Store review. |
| `SCR-SAF-01` | Safety Centre | `safety_centre` | Remove Aadhaar `user_verification` link & replace `"ID Verified"` badge with `"Email Verified"`. |
| `SCR-SAF-02` | Meet Safely Guide | `meet_safely_guide`, `safety_tips_before_joining` | Strip Phase 2 check-in copy; also reuse as `SafetyChecklistSheet` for first 3 lifetime joins. |
| `SCR-SAF-03` | Emergency Information | `emergency_information` | Anchor official `112 / 100 / 1091 / 108` numbers with offline availability guarantee. |
| `SCR-SAF-04` | Blocked Users | `blocked_users` | Plain minimal unblock rows + clear reconnection disclaimer. |
| `SCR-SAF-05` | Unified Report & Confirmation | `report_activity`, `report_community`, `report_conversation`, `report_details`, `report_host`, `report_reason`, `report_submitted`, `report_user`, `incident_report` | Unify 9 HTML files into 1 parameterized 2-step report flow + optional block toggle + confirmation. |
| `SCR-SAF-06` | Moderation & Report Status | `moderation_status` | Read-only reporter status tracking (`Submitted`, `Under Review`, `Action Taken`, `Closed`). |
| **Overlays (×8)** | Shared Dialogs, Sheets & States | `filter_bottom_sheet`, `sort_results`, `camera_capture`, `image_picker`, `image_crop`, `image_preview`, `remove_image_confirmation`, `upload_failed`, `initial_loading`, `refreshing`, `pagination_loading`, `form_submission`, `success_confirmation`, `validation_error`, `no_data`, `no_internet`, `server_unavailable`, `maintenance_mode`, `retry` | Normalized into `FilterBottomSheet`, `SortBottomSheet`, `PrePermissionModal`, `ConfirmDialog`, `ImagePickerCropModal`, `SafetyChecklistSheet`, `OfflineStatusBanner`, `ToastBanner`. |

> **Major Excluded Stitch Groups (Deferred Cleanly):** `spontaneous_*` (`10` screens — Phase 2), `people_search`/`people_filters`/`suggested_people` (`3` — Phase 2), `create_community`/`community_posts`/`community_chat`/`community_invite` (`10` — Phase 2), `activity_waitlist`/`activity_check_in`/`rate_*`/`qr_invite` (`13+` — Phase 2/3), `experiences_*`/`booking_*`/`payment_*`/`host_dashboard`/`host_earnings` (`36` — Phase 3), `user_verification` Aadhaar KYC (`2` — Phase 3 Paid Hosts only), `Extroly Admin — ...` (`24` — Internal web ops dashboard).

---

## 21. Missing Design Assets

The following concrete UI screens, component sheets, and bundled media assets are **absent from the Stitch archive** and must be designed/sourced before implementation sprint kick-off:

1. **6 Missing MVP UI Flow Specifications (No Direct Stitch Mockup):**
   - **Peer Host Pending Join Requests Queue (`SCR-ACT-02` Host View)** + Remove Participant Confirmation Reason Modal *(Stitch `host_participant_management` depicts Phase 3 paid booking cards `#EXP-9042 · Paid ₹1,457`)*.
   - **Host Edit Activity (`SCR-CRT-05`)** with `"Notify all joined participants?"` impact confirmation dialog + **Host Cancel Activity Reason Bottom Sheet**.
   - **Host Mark Complete & Silent Attendance Toggle (`SCR-ACT-04` Host View)**.
   - **Community Detail Landing Screen (`SCR-COM-02`)** combining overview, `Join Community` CTA, and `Plans | Members | Rules` tabs *(Stitch `community_preview` is actually a Create Community final preview screen)*.
   - **Under-18 DPDP Age Gate Restriction Screen (`SCR-AUTH-07`)**.
   - **Blocked-User-in-Shared-Group-Chat Warning Banner & Unauthenticated Deep-Link Resume Transition State**.
2. **Missing Component Sticker Sheet Files:** `extroly_design_system.md` references `@components/avatar.html`, `button.html`, `card.html`, `chip.html`, and `searchbar.html`, **which do not exist inside the ZIP archive** (`0` files). Component specifications in Section 11 replace this gap directly for React Native implementation.
3. **Bundled Production Illustrations & Map/Empty Art (`assets/` Kit):** Replace all temporary Stitch `https://lh3.googleusercontent.com/aida/...` image URLs with locally bundled WebP/SVG assets (`3× Welcome Slides`, `1× Home Pune Hero`, `1× Communities Hero`, `1× Profile Sky Banner`, `8× Category Default Covers`, `4× EmptyState Spot Illustrations`).
4. **Adaptive App Icon & Splash Binary Kit:** Generate `1024×1024px` iOS app icon (`#0037B0` full-bleed + centered white geometric emblem), Android adaptive foreground (`66%` safe circle) + background layer (`#0037B0`), and monochrome Android 13+ themed icon from the verified Section 6.1 SVG mark.
5. **Custom Branded Mapbox Style JSON (`SCR-EXP-02`):** Author/configure Mapbox Studio style tinted to `#F6FAFE` land, `#EAEEF2` parks/water, `#FFFFFF` roads, and `#434655` muted Pune locality labels.

---

## 22. Open Questions

All design open questions below tie directly to unresolved decisions in [PRD Section 27](../product/PRD.md#27-open-questions-requiring-founder-decisions) and [APP_FLOW Section 23](../product/APP_FLOW.md#23-open-questions):

1. **MVP Communities Depth (`PRD #3`):** If founders promote Self-Serve Community Creation (`SCR-COM-03`) or Discussion Posts/Chat (`SCR-COM-04`) into MVP, engineering must build the `[Phase 2 Reference Brief]` specs in Section 12.5 immediately alongside seed browsing.
2. **Invite-Link-Only Private Activities (`PRD #6`):** If approved for MVP launch, `SCR-CRT-01` / `SCR-CRT-03` need an `Open City Discovery vs Invite-Link Only` toggle (patterned after Stitch `activity_visibility`), and cards require a clean `"Invite-only"` privacy lock badge.
3. **Women-Only Activity Tag & Visual Badge (`PRD #7`):** If approved for India safety, define exact pill styling (`#8EE0FD` / `#00647B` Ocean Teal `"Women-only circle"` badge—never pink cliché!) on `SCR-CRT-03`, `SCR-ACT-01`, and `FilterBottomSheet`.
4. **Pre-Connection Host-to-Joiner 1:1 DMs (`PRD #5`):** If hosts are permitted to DM pending/approved joiners prior to Friendship connection, `SCR-ACT-02` request cards need a secondary `"Message"` button and `SCR-MSG-02` header needs an explicit `"Activity Logistics Thread"` disclosure badge.
5. **Post-Activity Attendance Marking Policy (`PRD #8`):** Confirm whether Hosts on `SCR-ACT-04` are strictly optional or required to tap `"Mark Complete"` before leaving completion recap.
6. **Monospace Rupee Symbol (`₹`) Font Rendering Audit:** Verify during native font bundling (`expo-font`) on low-end Android devices whether `Space Mono` renders the Indian Rupee `₹` glyph cleanly alongside digits or needs an automatic `Instrument Sans` inline glyph span for `₹` in `₹220 · Deccan`.
7. **Proceeding to Prompt 05 (Backend Schema & API):** Founders/Product to review & confirm any UI-dependent scope items above (`Invite-only`, `Women-only`, `Host-to-Joiner DMs`, `MVP Communities`) before finalizing PostgreSQL schema enums and REST DTO endpoints in `BACKEND_SCHEMA_API.md`.
