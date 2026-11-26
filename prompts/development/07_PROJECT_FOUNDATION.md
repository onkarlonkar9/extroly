# Development Prompt 07 — Project Foundation (`TASK-001`)

## 1. Role
Act as a Senior Staff TypeScript Architect setting up a production monorepo workspace for **EXTROLY** (React Native Expo + NestJS Modular Monolith).

## 2. Project Context
EXTROLY (*"Create your own circle."*) is a Pune-first social activity and local friendship app built strictly around planned real-world activities (not dating). Phase 0 prepares the shared workspace conventions and developer documentation before any app framework code is added.

## 3. Documents to Read First
- `docs/technical/TRD.md` (§3, §5, §6, §18, ADR-009)
- `docs/planning/IMPLEMENTATION_PLAN.md` (`TASK-001`, §3, §4, §12)

## 4. Objective
Create the TypeScript monorepo workspace layout (`apps/mobile`, `apps/api`, `packages/contracts`), strict TypeScript base config, linting/formatting setup, `.env.example` templates, root `README.md`, and `docs/planning/PROGRESS_LOG.md`.

## 5. Exact Scope
- Root `package.json` configuring workspace packages (`apps/mobile`, `apps/api`, `packages/contracts`).
- `tsconfig.base.json` enforcing `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitAny: true`.
- Root `.eslintrc.*` / `eslint.config.*` & `.prettierrc` consistent across packages.
- `.gitignore` ignoring `node_modules`, `.env`, `.expo`, `dist`, native build caches while tracking `docs/` & `prompts/`.
- Root `README.md` documenting project overview, confirmed stack, Pune launch focus, prerequisites (including `expo-dev-client` vs Expo Go note for Mapbox), and local dev setup commands.
- Empty/stub `apps/api/.env.example` and `apps/mobile/.env.example`.
- `docs/planning/PROGRESS_LOG.md` initialized with the 46-task table from `IMPLEMENTATION_PLAN.md §12`.

## 6. Existing Files to Inspect
Inspect the repository root (`dir` / `ls`) and `docs/` tree before creating anything to verify there are no pre-existing `package.json`, `tsconfig`, or git hooks. Confirm `TRD ADR-009` Monorepo decision is approved before finalizing workspace paths.

## 7. Files Expected to Create or Modify
- `README.md`
- `package.json`
- `tsconfig.base.json`
- `.prettierrc` & ESLint config
- `.gitignore`
- `apps/api/.env.example`
- `apps/mobile/.env.example`
- `packages/contracts/package.json` & `tsconfig.json` (scaffold only)
- `docs/planning/PROGRESS_LOG.md`

## 8. Implementation Requirements
- Pick compatible LTS package manager workspace configuration (`pnpm` or `npm` workspaces; if using `pnpm`/React Native Metro, include clean Metro resolution notes).
- Separate public mobile environment keys strictly under `EXPO_PUBLIC_*` (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_WS_URL`, `EXPO_PUBLIC_MAPBOX_TOKEN`); keep secrets (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `R2_SECRET_ACCESS_KEY`, `MAPBOX_DOWNLOADS_TOKEN`) strictly out of client env examples.
- Do not invent outdated hard package version numbers blindly; resolve latest stable versions via package manager cleanly at install time.

## 9. UI/UX Reference Requirements
Not applicable (no UI screens in this task). Verify root `README.md` links cleanly to `docs/design/UI_UX_BRIEF.md` and `docs/design/README.md`.

## 10. API and Database Requirements
Not applicable (schemas/APIs arrive in `TASK-006..008`). Ensure `apps/api/.env.example` lists `PORT`, `DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `EMAIL_PROVIDER_*`, `R2_*`.

## 11. Validation Rules
- `tsconfig.base.json` must ban `any` implicitly and enforce `noUncheckedIndexedAccess: true`.
- `.env.example` files must contain synthetic placeholder tokens only (never real credentials).

## 12. Error Handling
Validate workspace scripts (`lint`, `typecheck`, `test`) exit non-zero cleanly when broken.

## 13. Testing Requirements
- Add minimal placeholder typecheck script in `packages/contracts` and run workspace-wide `lint` + `typecheck` confirming `0` errors.

## 14. Acceptance Criteria
1. Workspace root installs dependencies without peer conflict failures.
2. Root `README.md` accurately indexes `docs/` specs and states local setup requirements clearly.
3. `PROGRESS_LOG.md` contains all `46` tasks (`TASK-001`..`TASK-046`) initialized to `NOT_STARTED` (marking `TASK-001` complete upon verification).
4. Zero real credentials committed; `EXPO_PUBLIC_` separation enforced.

## 15. Definition of Done
All checks pass cleanly (`lint`, `tsc --noEmit`), root `README.md` & `PROGRESS_LOG.md` committed cleanly, no stray boilerplate left.

## 16. Restrictions
- Do NOT write Expo app screens or NestJS controllers yet.
- Do NOT create Dockerfiles, Kubernetes manifests, Terraform, GitHub Actions, or cloud deployment scripts.
- Do NOT modify existing files inside `docs/product/`, `docs/technical/`, or `docs/design/stitch_application_ui_redesign/`.

## 17. Completion Report
After finishing, report:
1. Files created/modified.
2. Package manager & workspace resolution choices made.
3. Environment variables documented in `.env.example`.
4. Exact lint & typecheck commands executed and pass output.
5. `PROGRESS_LOG.md` update confirmation for `TASK-001`.
