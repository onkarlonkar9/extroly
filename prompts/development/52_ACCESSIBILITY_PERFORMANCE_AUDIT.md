# Development Prompt 52 — Final Accessibility, Consistency & Performance Sign-Off (`TASK-046`)

## 1. Role
Act as a Senior Mobile Accessibility Specialist & Staff Release Engineer executing EXTROLY's final launch-readiness quality audit across all `47` canonical MVP screens.

## 2. Project Context
This final Phase 15 task ensures every MVP screen delivers WCAG 2.1 AA visual clarity, full TalkBack/VoiceOver usability, responsive font scaling (`1.35×`), reduced-motion discipline (`100ms`/`220ms`/`150ms`), and target Pune mobile performance (`<= 2.5s` cold start, smooth 60 FPS scroll/Mapbox render) before founder pilot approval (`UI_UX_BRIEF §16–§19`, `TRD §15 & §17`).

## 3. Documents to Read First
- `docs/design/UI_UX_BRIEF.md` (§16 Motion, §17 Responsive, §18 Accessibility, §19 Design Consistency Checklist)
- `docs/technical/TRD.md` (§15 Performance Requirements, §17 Accessibility)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-046`, §16 Definition of Project Completion)

## 4. Objective
Audit every single one of the `47` MVP screens against `UI_UX_BRIEF §19`, validate WCAG contrast, `>= 48dp` interactive targets (`hitSlop`), screen-reader focus order, `1.35×` OS dynamic font scaling, reduced motion, and cold-launch timings—applying minimal polish fixes cleanly and running the final full regression suite!

## 5. Exact Scope
Execute and document all checks across `apps/mobile`:
- **Design & Privacy Consistency Audit (`UI_UX_BRIEF §19`):** Automated AST/grep + screen walkthrough checking:
  - `0` uses of `#747686` (`outline`) on body/caption text (`must be #434655` or darker).
  - `0` instances of `lh3.googleusercontent.com`, `4.9★` ratings, `#EXT-4821` QR codes, Waitlists, Aadhaar KYC, or Tab 4 `Groups`.
  - Uniform `16dp` horizontal margins across primary screens (`SCR-AUTH-03`, `SCR-MSG-02`, etc.).
- **Touch Targets & Dynamic Font Scaling (`1.35×`):** Inspect compact cards, `BottomTabBar`, `FilterChip` strips, `ActivityCard` Spot Rings, `MapPreviewCard`, and `IconButton` circles (`hitSlop` reaching `>= 48dp`) on both compact (`<= 360dp`) and `1.35×` OS font-size settings—patch wrapping/truncation regressions cleanly!
- **Typography Check:** Verify `Space Mono` `₹` Indian Rupee glyph rendering alongside numbers on Android emulator (`₹220`) — switch symbol glyph cleanly to `Instrument Sans` inline span if clipped.
- **Screen Reader & Reduced Motion Sweep:** Traverse Home -> Explore -> Map Pin Cluster List -> Activity Detail -> Chat -> Safety Centre -> Settings using Android TalkBack / iOS VoiceOver verifying sensible focus order, composite card labels, color-independent unread/error indicators, and static skeletons under Reduced Motion (`AccessibilityInfo`).
- **Performance Benchmark:** Measure cold start interactive time on mid-range Android emulator (`<= 2.5s` goal with lazy-loaded Mapbox) and check smooth FlatList scrolling (`0` dropped JS frames on Metro perf monitor).
- **Final Regression:** Re-run full Backend (`apps/api`) + Mobile (`apps/mobile`) unit/RNTL/integration + Maestro E2E suites after all final edits!

## 6. Existing Files to Inspect
Inspect `apps/mobile/src/**`, `apps/mobile/app/**`, `docs/planning/PROGRESS_LOG.md`, and `UI_UX_BRIEF §18–19`.

## 7. Files Expected to Create or Modify
- Minimal targeted layout/a11y/font polish edits inside `apps/mobile/src/**` & `apps/mobile/app/**`
- `docs/planning/PROGRESS_LOG.md` (final `COMPLETED` updates + Launch Readiness Checklist summary)

## 8. Implementation Requirements
- Avoid refactoring working business logic—restrict changes strictly to verified visual, accessibility, contrast, or performance polish issues.
- Re-run tests **after the final edit**—never report stale pre-edit test counts!

## 9. UI/UX Reference Requirements
100% conformance with `UI_UX_BRIEF §19` Design Consistency Checklist across all `47` screens + `8` overlays.

## 10. API and Database Requirements
Read-only verification against live seeded local API; confirm zero accidental client requests introduced on boot.

## 11. Validation Rules
Confirm `₹` formatting & `<= 4` field density rules hold uniformly even under `1.35×` OS scaling.

## 12. Error Handling
Verify screen readers read validation/error states assertively upon failed actions.

## 13. Testing Requirements
- Full final cross-repo test pass:
  - `@extroly/contracts` unit tests
  - `apps/api` Jest + PG/PostGIS + Supertest + Socket.IO E2E tests
  - `apps/mobile` Jest + RNTL + MSW + `5` Maestro E2E flows

## 14. Acceptance Criteria
1. Zero WCAG 2.1 AA contrast, `< 48dp` touch target, or clipped-text defects remain across all `47` MVP screens.
2. Reduced Motion disables pulse/shimmer cleanly.
3. Cold launch meets `<= 2.5s` target locally with lazy Mapbox confirmed.
4. `100%` of automated tests across backend & mobile pass cleanly after final polish edits.

## 15. Definition of Done
`PROGRESS_LOG.md` marks `TASK-001` through `TASK-046` `COMPLETED` with exact executed command summaries, meeting `IMPLEMENTATION_PLAN.md §16`.

## 16. Restrictions
- Do NOT introduce new features, Phase 2 items, dark-mode toggles, or deployment/CI workflows.
- Report strictly observed test & timing measurements cleanly without fabricating results.

## 17. Completion Report
Report every audited screen/check outcome, polished files modified, observed cold-start/scroll metrics, final full-repo test suite results, and MVP Release Readiness confirmation in `PROGRESS_LOG.md`.
