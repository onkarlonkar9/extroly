# Building EXTROLY with Real Mapbox Map

## 🗺️ Why You're Not Seeing the Real Map

**Current situation:**
- Running in **Expo Go** (scan QR code)
- Expo Go doesn't include Mapbox native modules
- Shows fallback or web version instead

**What you need:**
- **Development Build** with Mapbox compiled in
- This creates a custom version of your app with native Mapbox

---

## 🚀 Quick Start: Build with EAS

### Option 1: Build for Android (Easiest)

```bash
cd apps/mobile

# Install EAS CLI globally
npm install -g eas-cli

# Login to Expo account
eas login

# Configure EAS
eas build:configure

# Build Android development client
eas build --profile development --platform android
```

**Wait time:** ~15-20 minutes

**Result:** Download APK and install on your Android phone

### Option 2: Build for iOS (Requires Mac)

```bash
# Build iOS development client  
eas build --profile development --platform ios
```

**Result:** Download and install via TestFlight or direct IPA

---

## 📱 After Building

### 1. Install the Development Build

**Android:**
- Download APK from EAS build page
- Install on your phone (allow unknown sources)

**iOS:**
- Use TestFlight or Apple Configurator
- Or use `eas build:run`

### 2. Start the Development Server

```bash
cd apps/mobile
npx expo start --dev-client
```

### 3. Launch the App

- Open the **EXTROLY Development** app (not Expo Go)
- Tap to connect to your dev server
- Navigate to Explore → Map

### 4. See the Real Map! 🎉

You should now see:
- ✅ Real Mapbox street map of Pune
- ✅ Interactive pan, zoom, rotate
- ✅ 45° 3D perspective (Snapchat style)
- ✅ Activity pins with real GPS locations
- ✅ Spontaneous user markers (green)
- ✅ Your blue location marker
- ✅ All map controls working

---

## ⚡ Local Alternative: Prebuild (Advanced)

If you want to build locally without EAS:

### Android (Requires Android Studio)

```bash
cd apps/mobile

# Generate native code
npx expo prebuild --platform android --clean

# Run on connected device or emulator
npx expo run:android
```

### iOS (Requires Mac + Xcode)

```bash
# Generate native code
npx expo prebuild --platform ios --clean

# Run on connected device or simulator
npx expo run:ios
```

**Note:** This requires Android Studio or Xcode installed.

---

## 🔧 Troubleshooting

### "Module @rnmapbox/maps not found"

**Solution:** You're in Expo Go. Build a development client.

### "MAPBOX_DOWNLOADS_TOKEN missing"

**Solution:** Add to `apps/mobile/.env`:
```env
MAPBOX_DOWNLOADS_TOKEN=your_secret_token_here
```

Get from: https://account.mapbox.com/access-tokens/ (create a secret token)

### Build fails on EAS

Check:
1. `eas.json` exists in `apps/mobile/`
2. Run `eas build:configure` again
3. Check Expo account has build minutes

### Map shows "Mapbox token not configured"

**Solution:** Add to `apps/mobile/.env`:
```env
EXPO_PUBLIC_MAPBOX_TOKEN=your_public_token_here
```

Get from: https://account.mapbox.com/access-tokens/ (create a public token)

---

## 📋 What's Different in Development Build?

| Feature | Expo Go | Development Build |
|---------|---------|-------------------|
| Mapbox native | ❌ No | ✅ Yes |
| Real map tiles | ❌ No | ✅ Yes |
| 3D buildings | ❌ No | ✅ Yes |
| GPS tracking | ⚠️ Limited | ✅ Full |
| Performance | ⚠️ Slower | ✅ Faster |
| Install size | Small | Larger |
| Update method | Scan QR | Dev server |

---

## 🎯 Recommended Flow

**For development:**
```bash
# Build once
eas build --profile development --platform android

# Then work normally
npx expo start --dev-client
```

**For testing:**
- Use Development Build for map features
- Use Expo Go for quick UI changes (non-map screens)

---

## 📚 EAS Configuration

Your `eas.json` should look like:

```json
{
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "android": {
        "buildType": "apk"
      }
    },
    "preview": {
      "distribution": "internal"
    },
    "production": {
      "autoIncrement": true
    }
  }
}
```

---

## ⏱️ Time Estimates

- **First build:** 15-20 minutes (EAS cloud)
- **Local prebuild:** 5-10 minutes + Android Studio setup
- **Subsequent changes:** Instant (dev server hot reload)

---

## 💡 Pro Tips

1. **Build once, use many times** - Dev build lasts for all code changes
2. **Use `--clear` flag** if map doesn't update: `npx expo start --clear`
3. **Keep both** - Expo Go for quick tests, Dev build for map work
4. **Check logs** - `adb logcat` (Android) or Xcode console (iOS) for native errors

---

## 🚀 Ready to Build?

Run this now:

```bash
cd apps/mobile
npm install -g eas-cli
eas login
eas build --profile development --platform android
```

Download the APK when done and install it on your phone. Then you'll see the **real Snapchat-style Mapbox map**! 🗺️

---

**Questions?**
- EAS Build Docs: https://docs.expo.dev/build/introduction/
- Mapbox Setup: https://github.com/rnmapbox/maps/wiki/expo
