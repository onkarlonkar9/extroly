# Development Prompt 10 — Design System Tokens, Fonts & Brand Assets (`TASK-004`)

## 1. Role
Act as a Senior Design Systems Engineer implementing verified visual tokens, typography, iconography, motion timing, and SVG brand assets for React Native.

## 2. Project Context
EXTROLY follows a verified Light-Mode-first palette ("Crisp Pune Social Atlas") derived from `extroly_design_system.md` and audited strictly in `docs/design/UI_UX_BRIEF.md`.

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§5 Visual Direction, §6 Brand Usage, §7 Design Tokens, §8 Typography, §9 Spacing, §10 Shape & Elevation, §15 Illustration & Iconography, §16 Motion)
- `docs/design/stitch_application_ui_redesign/extroly_design_system.md`
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-004`)

## 4. Objective
Centralize all design tokens (`light` MVP active + `dark` Phase-2-ready), load SIL OFL fonts (`Sora`, `Instrument Sans`, `Space Mono`), build `<AppIcon />` (`Material Symbols Outlined`), `<ExtrolyBrandMark />` SVG, motion helpers (`100ms`/`220ms`/`150ms`), and local placeholder artwork eliminating temporary Google URLs.

## 5. Exact Scope
- `src/shared/theme/tokens.ts`: Verified palette **explicitly preserving UI/UX Brief corrections** (`surface: '#F6FAFE'`, `surfaceContainerLowest: '#FFFFFF'`, `surfaceContainer: '#EAEEF2'`, `surfaceVariant: '#E0E1F4'`), plus extended semantic `success` (`#146C2E` / `#DCFCE7`), `warning` (`#9A5000` / `#FEF3C7`), `disabled`, and `scrimModal` tokens.
- `src/shared/theme/typography.ts`: Exact `13` typographic styles (`display-lg` down to `label-sm` & `mono-sm`), `includeFontPadding: false` Android helper, `tabular-nums` helper, and `₹` Indian Rupee font safety wrapper (using `Instrument Sans` if `Space Mono` `₹` glyph has metric glitches on Android).
- `src/shared/theme/spacing.ts` (`4dp` grid + `16dp` `pageMargin`, `96dp` tab bottom clearance) & `shapes.ts` (`sm: 8`, `default: 12`, `md: 14`, `lg: 16`, `xl: 20`, `2xl: 28`, `full: 9999`) + restrained tonal `elevation` tokens.
- `src/shared/theme/motion.ts` (`stateChange: 100`, `surfaceEnter: 220`, `surfaceExit: 150`) + `useReducedMotion()` hook respecting OS accessibility settings.
- Font assets bundled locally via `@expo-google-fonts/sora`, `@expo-google-fonts/instrument-sans`, `@expo-google-fonts/space-mono` (or `.ttf` in `assets/fonts/`) loaded before splash hides.
- `<ExtrolyBrandMark />` SVG rendering BOTH Stitch-verified variants (`Container Cobalt #0037B0` badge & `Splash Inverted White-Tile` mark per `UI_UX_BRIEF §6.1` exact geometry—**do NOT redesign!**).
- `<AppIcon />` wrapper supporting `Material Symbols Outlined` (`15, 18, 20, 22, 24, 30` sizes, `filled?: boolean`).
- Clean lightweight bundled placeholder illustrations in `assets/illustrations/` (`Welcome x3`, `Hero x3`, `Category Defaults x8`, `Empty States x4`) using EXTROLY Cobalt/Teal/Ice palette.

## 6. Existing Files to Inspect
Inspect `apps/mobile/package.json`, `apps/mobile/app/_layout.tsx`, `docs/design/stitch_application_ui_redesign/splash/code.html` & `home/code.html` (exact SVG logo paths).

## 7. Files Expected to Create or Modify
- `apps/mobile/src/shared/theme/tokens.ts`, `typography.ts`, `spacing.ts`, `shapes.ts`, `motion.ts`, `index.ts`
- `apps/mobile/src/shared/hooks/useReducedMotion.ts`
- `apps/mobile/src/shared/components/ExtrolyBrandMark.tsx`
- `apps/mobile/src/shared/components/AppIcon.tsx`
- `apps/mobile/assets/illustrations/*` & `src/shared/assets/illustrations.ts`
- `apps/mobile/app/_layout.tsx` (font preload wiring)
- `apps/mobile/src/shared/theme/__tests__/tokens.test.ts`

## 8. Implementation Requirements
- Enforce **Light Mode active** in MVP (`ThemeProvider` exposes active Light theme while storing `dark` tokens typed for Phase 2).
- Never allow raw hex strings or `outline` (`#747686`) mapped as readable text tokens.
- Keep vector/illustration assets small, local, and non-blocking (`react-native-svg` or compressed `.webp`).

## 9. UI/UX Reference Requirements
- Exact match to `UI_UX_BRIEF §6–§10, §15, §16, §18.1`.
- Brand Mark SVG `viewBox="0 0 32 32"` must match paths from `splash/code.html` & `home/code.html`.

## 10. API and Database Requirements
Map `defaultCoverKey` slugs cleanly (`wellness`, `cafes`, `sports`, `outdoors`, `board-games`, `creative`, `books-film`, `tech-social`) to match `activity_categories.default_cover_key` in `BACKEND_SCHEMA_API §4.4`.

## 11. Validation Rules
- Contrast test script checking token pairs satisfy WCAG AA (`>= 4.5:1` text, `>= 3:1` UI bounds).

## 12. Error Handling
Fallback cleanly to system sans / `#E0E1F4` tinted surface if any SVG asset or custom font fails async load in tests.

## 13. Testing Requirements
- Jest unit tests verifying token integrity, exact WCAG AA contrast on all foreground/background pairs, typography scale completeness (`13` tokens), and `AppIcon` / `ExtrolyBrandMark` RNTL snapshots.

## 14. Acceptance Criteria
1. All `13` typographic tokens, `Light + Dark` color palettes, `7` radius tokens, and `3` motion timings exist centrally in `src/shared/theme/`.
2. Fonts load cleanly in Expo Dev Build before splash dismissal.
3. Zero external `lh3.googleusercontent.com` links referenced.

## 15. Definition of Done
Theme exports clean TS types, contrast & render unit tests pass `100%`; update `TASK-004` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT redesign the EXTROLY SVG logo mark.
- Do NOT copy unapproved inline hex overrides from raw HTML prototypes.
- Do NOT build feature screens or DevOps configs.

## 17. Completion Report
Report created theme/asset files, font bundling approach, verified brand SVG parity, and Jest unit test results.
