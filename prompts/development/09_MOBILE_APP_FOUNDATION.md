# Development Prompt 09 — Mobile App Foundation (`TASK-003`)

## 1. Role
Act as a Senior React Native & Expo Lead specializing in Expo Router, TypeScript, Native Config Plugins (`@rnmapbox/maps`), and production mobile shells.

## 2. Project Context
EXTROLY is an Android & iOS social activity app launching in Pune. Because it uses native **Mapbox (`@rnmapbox/maps`)**, the app must configure Expo Development Builds (`expo-dev-client`) from Day 1 rather than Expo Go.

## 3. Documents to Read First
- `docs/product/PRD.md` (§21 Navigation Requirements)
- `docs/technical/TRD.md` (§3, §5 Mobile Architecture, §17 Platform Compatibility)
- `docs/product/APP_FLOW.md` (§2 Application Navigation Architecture)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-003`)

## 4. Objective
Bootstrap `apps/mobile` using Expo + TypeScript + Expo Router with the canonical `5`-tab shell (`Home`, `Explore`, `Create (+)`, `Inbox`, `Profile`), Dev-Build Mapbox plugin config, SafeArea context, TanStack Query provider, and base route layout groups.

## 5. Exact Scope
- Initialize `apps/mobile` with compatible stable Expo SDK libraries via `npx expo install` compatibility checks.
- Configure `app.config.ts` registering `@rnmapbox/maps` Config Plugin (reading `MAPBOX_DOWNLOADS_TOKEN` safely outside JS bundle), `expo-secure-store`, `expo-notifications`, `expo-location` (`NSLocationWhenInUseUsageDescription` — **NO background location permissions!**), and `extroly://` URI scheme.
- Install confirmed dependencies: `expo-router`, `expo-dev-client`, `zustand`, `@tanstack/react-query`, `expo-secure-store`, `expo-image`, `@react-native-community/netinfo`, `react-native-safe-area-context`, `react-hook-form`, `@hookform/resolvers`.
- Setup Expo Router skeleton: `(auth)/_layout.tsx`, `(onboarding)/_layout.tsx`, `(tabs)/_layout.tsx` (`index`, `explore`, `create-trigger`, `inbox`, `profile`), plus placeholder stack groups (`activities/[id]`, `activities/create`, `chat/[threadId]`, `communities`, `safety`, `settings`) hiding the bottom bar cleanly on pushed child screens.

## 6. Existing Files to Inspect
Inspect workspace `package.json`, `tsconfig.base.json`, `packages/contracts/`, and `apps/mobile/.env.example`.

## 7. Files Expected to Create or Modify
- `apps/mobile/package.json`
- `apps/mobile/tsconfig.json` & `metro.config.js` (monorepo resolution)
- `apps/mobile/app.config.ts`
- `apps/mobile/app/_layout.tsx`
- `apps/mobile/app/(tabs)/_layout.tsx` + 5 minimal route placeholder files
- `apps/mobile/app/(auth)/_layout.tsx` & `app/(onboarding)/_layout.tsx`
- `apps/mobile/src/shared/hooks/useKeyboardAndSafeArea.ts`

## 8. Implementation Requirements
- **Canonical Tab Order (`APP_FLOW §2.1`):** Slot 1 `Home`, Slot 2 `Explore`, Slot 3 `Create` (`tabPress` event prevented -> opens modal `/activities/create`), Slot 4 **`Inbox`** (never `Groups`), Slot 5 `Profile`.
- Configure Android `adjustResize` / keyboard handling and safe-area edge wrapping cleanly.
- Omit any `NSLocationAlways*` or `ACCESS_BACKGROUND_LOCATION` permissions completely.

## 9. UI/UX Reference Requirements
Reserve full theme tokens & final styled components for `TASK-004` & `TASK-005`; here ensure clean placeholder tab routing, `Tab 3 +` modal intercept, and `hide` tab bar on child pushes.

## 10. API and Database Requirements
Initialize `QueryClient` root provider (`TanStack Query`) with sensible staleTime defaults; API fetch client wires in `TASK-011`.

## 11. Validation Rules
- Verify `EXPO_PUBLIC_` env typing fails safely on missing keys or gracefully warns in dev.
- Confirm `@rnmapbox/maps` Dev Client requirement clearly inside `apps/mobile/README.md` or root `README.md`.

## 12. Error Handling
Include root React ErrorBoundary fallback wrapping `<Slot />` / `<Stack />` in `app/_layout.tsx`.

## 13. Testing Requirements
- Jest / React Native Testing Library navigation smoke test verifying all `5` tabs register cleanly, `Create` tab intercepts without rendering a blank tab view, and `pnpm/npm typecheck` passes with strict mode.

## 14. Acceptance Criteria
1. Metro bundler compiles workspace (`packages/contracts` imports cleanly in `apps/mobile`).
2. `npx expo prebuild --clean` (dry-run or native check) validates `app.config.ts` plugin configuration cleanly with zero background-location permission keys.
3. `5` primary tabs route accurately and child push routes hide the bottom bar.

## 15. Definition of Done
`tsc --noEmit`, lint, and navigation smoke tests pass cleanly; update `TASK-003` in `PROGRESS_LOG.md`.

## 16. Restrictions
- Do NOT hardcode invented Expo package versions in docs blindly—use verified `npx expo install` compatibility.
- Do NOT build auth logic, design tokens, or backend APIs in this task.
- Do NOT add CI/CD, EAS cloud secrets pipelines, or Docker config.

## 17. Completion Report
Report installed Expo SDK & verified compatible packages, `app.config.ts` permissions check, route tree created, and test results.
