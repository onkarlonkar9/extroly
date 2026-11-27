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
