# Development Prompt 11 — Reusable Core UI Component Library (`TASK-005`)

## 1. Role
Act as a Senior React Native UI Engineer building an accessible, composable design-system component library.

## 2. Project Context
Every screen in EXTROLY reuses shared primitives in `src/shared/components/` rather than styling ad-hoc views (`TRD §5.2`, `UI_UX_BRIEF §11`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§9 Spacing, §10 Shapes, §11 Reusable Components, §17 Responsive, §18 Accessibility)
- `docs/design/stitch_application_ui_redesign/filter_bottom_sheet/code.html`
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-005`)

## 4. Objective
Implement and thoroughly unit-test all base UI primitives (`Navigation`, `Buttons`, `Inputs`, `Avatars/Chips/Empty/Skeleton`, and `Feedback Overlays`) aligned 1:1 with `UI_UX_BRIEF §11`.

## 5. Exact Scope
Build reusable primitives (no hardcoded screen routing inside):
- **Navigation:** `BottomTabBar` (5 slots `Home|Explore|Create|Inbox|Profile` with elevated `-16dp` `+` FAB, live Inbox badge, `96dp` clearance rule), `TopAppHeader` (`IllustratedHero`, `StickyBar`, `WizardStepBar` variants), `SegmentedTabPills`.
- **Buttons:** `Button` supporting `primary`, `leadingIconAnchor` (`40dp` left circle + centered label), `secondary`, `tertiary`, `destructive` (solid & outline), `loading` spinner, `disabled` (`#E4E9ED` fill), plus `IconButton` (`36dp`/`40dp` visual + mandatory **`hitSlop` ensuring `>= 48×48dp` interactive hitbox!**).
- **Inputs:** `TextInputField` (focus `#0037B0`, error `#BA1A1A`, warning `#9A5000`, multiline + `mono-sm` counter, password visibility toggle), `SearchBar` (debounced helper + clear button), `PickerField`.
- **Content Helpers:** `Avatar` (`28–96dp`, `#E0E1F4` initials fallback, editable badge variant), `AvatarStack` (`-8dp` overlap, `2dp` white ring, `+N` Cobalt pill), `FilterChip` (`>= 44dp` touch height via hitSlop), `PillBadge`, `SectionHeader`, `EmptyState`, `SkeletonLoader` (halting shimmer under `useReducedMotion()`), `StateWrapper`.
- **Overlays:** `BottomSheet` (`28dp` top radius, drag handle, `scrimModal`, `220ms/150ms` motion), `ConfirmDialog` (`28dp` radius, non-dismissible backdrop for destructive confirmations), `ToastBanner`, `OfflineStatusBanner`.

## 6. Existing Files to Inspect
Inspect `apps/mobile/src/shared/theme/`, `AppIcon.tsx`, `ExtrolyBrandMark.tsx`, and Stitch inline `data-component-id` HTML examples (`home/code.html`, `activity_detail/code.html`, `filter_bottom_sheet/code.html`).

## 7. Files Expected to Create or Modify
- `apps/mobile/src/shared/components/BottomTabBar.tsx`, `TopAppHeader.tsx`, `SegmentedTabPills.tsx`, `Button.tsx`, `IconButton.tsx`, `TextInputField.tsx`, `SearchBar.tsx`, `PickerField.tsx`, `Avatar.tsx`, `AvatarStack.tsx`, `FilterChip.tsx`, `PillBadge.tsx`, `SectionHeader.tsx`, `EmptyState.tsx`, `SkeletonLoader.tsx`, `BottomSheet.tsx`, `ConfirmDialog.tsx`, `ToastBanner.tsx`, `OfflineStatusBanner.tsx`, `StateWrapper.tsx`, `index.ts`
- `apps/mobile/src/shared/components/__tests__/*.test.tsx`

## 8. Implementation Requirements
- Strictly use theme tokens from `TASK-004` (`0` inline hexes).
- Every `IconButton` (`36dp` / `32dp` visual) must compute/apply symmetric `hitSlop` achieving `>= 48dp` target size.
- Ensure `allowFontScaling` works cleanly up to `1.35×` (`flexShrink: 1` on button/chip labels so text never clips silently).
- Include explicit `accessibilityRole`, `accessibilityLabel`, `accessibilityState` (`disabled`, `selected`, `busy`, `checked`) on every interactive primitive.

## 9. UI/UX Reference Requirements
- Bottom bar solid `#FFFFFF` + `1px` top border `#C4C5D7` (**NO frosted-glass blur**).
- `outline` `#747686` never applied to readable text labels.

## 10. API and Database Requirements
None (pure presentational/accessible UI primitives).

## 11. Validation Rules
- `TextInputField` must expose `errorMessage` (`#BA1A1A`) and `warningMessage` (`#9A5000`) props with `accessibilityLiveRegion="polite"` / `"assertive"`.

## 12. Error Handling
`StateWrapper` cleanly switches between `isLoading -> Skeleton`, `isError -> non-destructive Retry card`, and `isEmpty -> EmptyState`.

## 13. Testing Requirements
- Comprehensive **RNTL** suite testing: `Button` disabled/loading/onPress suppression, `IconButton` `hitSlop` bounds, `TextInputField` password toggle & error announcement, `ConfirmDialog` confirm/cancel callbacks, `SkeletonLoader` reduced-motion behavior, and `BottomTabBar` active `Inbox` label rendering.

## 14. Acceptance Criteria
1. All `19` core shared UI modules compile cleanly with strict TypeScript.
2. RNTL tests confirm accessibility roles & states across every interactive primitive.
3. Zero frosted-glass blur or un-tokenized colors used.

## 15. Definition of Done
RNTL component test suite passes `100%`, lint/typecheck pass; update `TASK-005` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT implement domain `ActivityCard` variants here (`TASK-017`).
- Do NOT add backend calls inside UI primitives.

## 17. Completion Report
Report exported components, RNTL test counts, verified accessibility (`hitSlop` & role checks), and `PROGRESS_LOG.md` status update.
