import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Normalize Mapbox Gradle/CocoaPods build-time secret token outside client JavaScript.
 * Reads MAPBOX_DOWNLOADS_TOKEN from build environment (never EXPO_PUBLIC_).
 */
if (process.env.MAPBOX_DOWNLOADS_TOKEN && !process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN) {
  process.env.RNMAPBOX_MAPS_DOWNLOAD_TOKEN = process.env.MAPBOX_DOWNLOADS_TOKEN;
}

const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const googleIosClientIdMatch = googleIosClientId?.match(
  /^(\d+)-([A-Za-z0-9_-]+)\.apps\.googleusercontent\.com$/,
);
const googleIosUrlScheme = googleIosClientIdMatch
  ? `com.googleusercontent.apps.${googleIosClientIdMatch[1]}-${googleIosClientIdMatch[2]}`
  : undefined;

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  main: 'expo-router/entry',
  name: 'EXTROLY',
  slug: 'extroly',
  // Keep one app deep-link scheme; native Google sign-in uses the platform SDK.
  scheme: 'extroly',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  platforms: ['ios', 'android', 'web'],
  extra: {
    eas: {
      projectId: '8cf81eac-68ea-4056-871c-e18f0e1f38ef',
    },
  },
  ios: {
    bundleIdentifier: 'com.extroly.app',
    supportsTablet: false,
    associatedDomains: ['applinks:extroly.in'],
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'EXTROLY uses your approximate location while open to detect your Pune neighborhood and show nearby activities. Your exact address is never shared.',
    },
  },
  android: {
    package: 'com.extroly.app',
    softwareKeyboardLayoutMode: 'resize',
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: 'extroly.in', pathPrefix: '/invite/' }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
    blockedPermissions: [
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      'android.permission.ACTIVITY_RECOGNITION',
    ],
  },
  plugins: [
    'expo-router',
    'expo-dev-client',
    '@rnmapbox/maps',
    '@react-native-community/datetimepicker',
    [
      'expo-image-picker',
      {
        photosPermission:
          'EXTROLY lets you choose a profile photo. You can continue setup without one.',
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    [
      'expo-secure-store',
      {
        configureAndroidBackup: false,
        faceIDPermission: false,
      },
    ],
    [
      'expo-notifications',
      {
        color: '#1D4ED8',
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'EXTROLY uses your approximate location while open to detect your Pune neighborhood and show nearby activities. Your exact address is never shared.',
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        isIosBackgroundLocationEnabled: false,
        isAndroidBackgroundLocationEnabled: false,
        motionUsagePermission: false,
      },
    ],
    ...(googleIosUrlScheme
      ? [['react-native-nitro-google-signin', { iosUrlScheme: googleIosUrlScheme }]]
      : []),
    'expo-web-browser',
  ],
  experiments: {
    typedRoutes: true,
  },
});
