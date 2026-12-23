# EXTROLY Mobile App (`@extroly/mobile`)

> **CRITICAL: Expo Development Build Required (Not Expo Go)**  
> Because EXTROLY embeds native Mapbox vector maps via `@rnmapbox/maps`, the app **cannot run inside standard Expo Go**. Always build and launch using an **Expo Development Build** (`expo-dev-client`).

## Prerequisites

- Copy `apps/mobile/.env.example` to `apps/mobile/.env`.
- Set public runtime variables (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_WS_URL`, `EXPO_PUBLIC_MAPBOX_TOKEN`).
- Set `MAPBOX_DOWNLOADS_TOKEN` (`sk.*`) **without** an `EXPO_PUBLIC_` prefix so it stays out of client JavaScript and only authenticates native Gradle/CocoaPods downloads if needed.

## Common Commands

- Native prebuild (Android / iOS): `npx expo prebuild --clean`
- Start Dev Client bundler: `npm run start --workspace=@extroly/mobile`
- Build & run Android Dev Build: `npm run android --workspace=@extroly/mobile`
- Build & run iOS Dev Build (macOS): `npm run ios --workspace=@extroly/mobile`
- Typecheck & tests: `npm run typecheck --workspace=@extroly/mobile` / `npm run test --workspace=@extroly/mobile`

## Google OAuth

Google signup requires a date of birth plus explicit Terms/Privacy and Community Safety Guidelines consent. The API enforces the 18+ rule and stores the current versioned consent record before opening a session; existing Google accounts missing either requirement are sent to signup completion.

- Android and iOS use Google's native sign-in SDK through `react-native-nitro-google-signin`; web uses `expo-auth-session`. Expo Go cannot load the native sign-in module. Use an Extroly development build on mobile.
- Create Web, Android, and iOS OAuth clients in the same Google Cloud project. The Android client must match package `com.extroly.app` and the installed build's signing SHA-1. The iOS client must match bundle ID `com.extroly.app`.
- Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to the Web client ID. The native SDK uses it to return an ID token. Set the Android and iOS IDs too; the iOS URL scheme is generated from the iOS client ID during prebuild.
- Set API `GOOGLE_OAUTH_CLIENT_IDS` to include the Web client ID (and optionally the Android and iOS IDs). The API verifies token signatures, issuer, expiry, and audience. `GOOGLE_OAUTH_CLIENT_ID` remains supported for deployments with one audience.
- Restart Metro after changing `.env` client IDs: `npx expo start --dev-client --clear`. Rebuild the development app after native dependency/config changes; Metro alone cannot add native modules. For EAS cloud builds, add the Google client IDs, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_WS_URL`, and Mapbox build variables to the EAS `development` environment; ignored local `.env` files are not uploaded to cloud builders.

## Session & API Client (TASK-011)

- `src/shared/api/client.ts`: `apiClient` for `EXPO_PUBLIC_API_URL`. Sends a UUID `X-Request-Id` and `Authorization: Bearer <accessToken>`, unwraps `{ success, data }`, and throws `ApiClientError` (`status`, `code`, `details`, `requestId`, `retryAfterSec`; `status 0` + `NETWORK_ERROR`/`TIMEOUT` for transport failures).
- Token 401s (`TOKEN_INVALID`, `UNAUTHORIZED`) share one in-flight `POST /auth/refresh`, then each request is replayed once. Credential 401s (`WRONG_PASSWORD`, `INVALID_CREDENTIALS`) never refresh.
- A rejected refresh (400/401/403, including `TOKEN_REUSE_DETECTED`) deletes the SecureStore token, clears the query cache, and sets `sessionExpiredNotice`. Offline, timeout, and 5xx keep the session.
- Storage rules: the access token is in memory only (`useAuthStore`, no persist middleware); the refresh token is only in `expo-secure-store` (`extroly.refreshToken`). AsyncStorage holds only queries that opt in with `meta: { persist: true }`.
- `src/features/auth/session.ts`: `bootstrapSession()` (cold start), `establishSession(response)` (after login/OTP), `logout()`, `clearLocalSession()`.
- `app/_layout.tsx` routes by `useAuthStore().status` (`bootstrapping` → splash or Retry, `unauthenticated` → Welcome, `needs_verification` → OTP, `needs_onboarding` → onboarding, `authenticated` → tabs). Deep links matching `/(activities|chat|communities|connections|notifications)/…` are stashed and resumed after auth.
- Tests: `src/shared/api/__tests__/refresh-lock.test.ts` runs in the Node environment with MSW 2 (`msw/node` has no `react-native` export, and MSW 3 is ESM-only).
