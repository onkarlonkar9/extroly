# Build EXTROLY Development Client

## Quick Build Commands

### Android (Local Build)

```bash
cd apps/mobile
npx expo run:android
```

**What this does:**
1. Installs Mapbox native modules
2. Builds custom development client APK
3. Installs on connected device/emulator
4. Starts Metro bundler

**Prerequisites:**
- Android Studio installed
- Android SDK configured
- Device connected or emulator running

---

### Android (Cloud Build with EAS)

```bash
cd apps/mobile

# Install EAS CLI globally (if not installed)
npm install -g eas-cli

# Login to Expo
eas login

# Build development client
eas build --profile development --platform android

# Wait for build (10-15 minutes)
# Download and install APK on your device
```

---

### iOS (Local Build - macOS only)

```bash
cd apps/mobile
npx expo run:ios
```

**Prerequisites:**
- macOS with Xcode installed
- iOS Simulator or physical device

---

### iOS (Cloud Build with EAS)

```bash
cd apps/mobile
eas build --profile development --platform ios

# Install on physical device via TestFlight or direct install
```

---

## Troubleshooting

### Error: "Android SDK not found"

**Solution:**
```bash
# Set ANDROID_HOME environment variable
# Windows (PowerShell):
$env:ANDROID_HOME = "C:\Users\onkar\AppData\Local\Android\Sdk"

# Add to PATH:
$env:PATH += ";$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\tools"

# Verify:
adb --version
```

### Error: "No devices found"

**Solution:**
```bash
# Check connected devices:
adb devices

# If empty, start emulator or connect physical device via USB
# Enable USB Debugging on Android device (Developer Options)
```

### Error: "Gradle build failed"

**Solution:**
```bash
cd apps/mobile/android
./gradlew clean

cd ..
npx expo run:android --no-bundler
```

### Error: "Metro bundler port in use"

**Solution:**
```bash
# Kill process on port 8081:
npx kill-port 8081

# Or use different port:
npx expo start --port 8082
```

---

## After Build Completes

### 1. App will launch automatically
### 2. You'll see the EXTROLY app with native Mapbox support
### 3. Navigate to Explore tab → Tap "Map" button
### 4. The interactive Snapchat-style map should load!

---

## Verification Checklist

- [ ] Dev client builds successfully
- [ ] App installs on device
- [ ] App launches without crashes
- [ ] Navigate to Explore → Map
- [ ] Map loads with tiles visible
- [ ] Can zoom/pan map
- [ ] Activity pins appear
- [ ] Tap pin shows preview card

---

## Next Development Workflow

Once development client is installed:

```bash
# Start development server:
cd apps/mobile
npm start

# Press 'a' for Android
# Or scan QR code with Expo Go (but Mapbox won't work)
# Or open in development client (Mapbox will work)
```

**Key Point:** You only need to rebuild the development client when:
- Adding new native modules
- Changing `app.json` config
- Updating Expo SDK

For JavaScript/TypeScript changes, just reload the app (shake device → Reload).

---

## Development Client Features

✅ Native Mapbox support
✅ Hot reload for JS changes
✅ Debug menu (shake device)
✅ React DevTools
✅ Performance monitor
✅ Network inspector

---

## Build Time Estimates

| Method | Time | Internet Required |
|--------|------|-------------------|
| Local Android | 5-10 min | No (after first build) |
| Local iOS | 5-10 min | No (after first build) |
| EAS Cloud Android | 10-15 min | Yes |
| EAS Cloud iOS | 15-25 min | Yes |

---

## Recommended: Local Build First

```bash
cd apps/mobile
npx expo run:android
```

This is fastest and doesn't require Expo account setup.

---

## If You Prefer Cloud Build (EAS)

### 1. Install EAS CLI
```bash
npm install -g eas-cli
```

### 2. Login
```bash
eas login
```

### 3. Configure (if first time)
```bash
eas build:configure
```

### 4. Build
```bash
eas build --profile development --platform android
```

### 5. Install
Download APK from EAS dashboard and install on device.

---

**Choose your method and let's build!** 🚀
