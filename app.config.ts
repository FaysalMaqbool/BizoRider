import {ExpoConfig, ConfigContext} from 'expo/config';
import {
  ConfigPlugin,
  withAppBuildGradle,
  withGradleProperties,
} from 'expo/config-plugins';

const DEVICE_ABIS = 'armeabi-v7a,arm64-v8a';

/** Packs only ABIs listed in reactNativeArchitectures, including prebuilt .so files from AARs (MapLibre etc.). */
const ABI_FILTER_GRADLE = `
        ndk {
            abiFilters(*((findProperty('reactNativeArchitectures') ?: '${DEVICE_ABIS}').split(',').collect { it.trim() }))
        }`;

/**
 * Ship only real-device CPU architectures in APKs.
 * x86 / x86_64 are emulator-only and add a large share of the APK size.
 * Override for an x86 emulator with: ./gradlew ... -PreactNativeArchitectures=x86_64
 */
const withDeviceAbisOnly: ConfigPlugin = cfg => {
  const withProps = withGradleProperties(cfg, mod => {
    const key = 'reactNativeArchitectures';
    mod.modResults = mod.modResults.filter(
      item => !(item.type === 'property' && item.key === key),
    );
    mod.modResults.push({type: 'property', key, value: DEVICE_ABIS});
    return mod;
  });
  return withAppBuildGradle(withProps, mod => {
    if (!mod.modResults.contents.includes('abiFilters(')) {
      mod.modResults.contents = mod.modResults.contents.replace(
        /(defaultConfig\s*\{[^}]*?versionName\s+"[^"]*")/,
        `$1${ABI_FILTER_GRADLE}`,
      );
    }
    return mod;
  });
};

export default ({config}: ConfigContext): ExpoConfig =>
  withDeviceAbisOnly({
  ...config,
  name: 'Bizo',
  slug: 'bizo-rider',
  version: '1.0.1',
  orientation: 'portrait',
  scheme: 'bizorider',
  userInterfaceStyle: 'light',
  icon: './assets/bizo-app-icon.png',
  splash: {
    image: './assets/bizo-logo-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#FFFFFF',
  },
  newArchEnabled: false,
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.squarecod.bizorider',
    buildNumber: '2',
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'Bizo uses your location to measure delivery distance for fuel.',
      NSLocationAlwaysAndWhenInUseUsageDescription:
        'Bizo tracks your route in the background only while a delivery is in progress.',
      NSLocationAlwaysUsageDescription:
        'Bizo tracks your route in the background only while a delivery is in progress.',
      UIBackgroundModes: ['location'],
    },
  },
  android: {
    package: 'com.squarecod.bizorider',
    versionCode: 2,
    adaptiveIcon: {
      foregroundImage: './assets/bizo-app-icon-foreground.png',
      backgroundColor: '#1B253E',
    },
    permissions: [
      'ACCESS_COARSE_LOCATION',
      'ACCESS_FINE_LOCATION',
      'ACCESS_BACKGROUND_LOCATION',
      'FOREGROUND_SERVICE',
      'FOREGROUND_SERVICE_LOCATION',
      'CAMERA',
      'READ_MEDIA_IMAGES',
    ],
  },
  plugins: [
    'expo-asset',
    // Fonts are loaded at runtime from src/theme/fonts.ts (App.tsx waits for
    // them). Not embedding them natively too avoids shipping each font twice.
    'expo-font',
    'expo-dev-client',
    '@maplibre/maplibre-react-native',
    'expo-file-system',
    'expo-localization',
    [
      'expo-notifications',
      {
        icon: './assets/bizo-logo-icon.png',
        color: '#E8651A',
        sounds: [],
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission:
          'Bizo needs photo access for profile and proof of delivery.',
        cameraPermission:
          'Bizo needs camera access for profile and proof of delivery.',
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          kotlinVersion: '1.9.25',
          compileSdkVersion: 35,
          targetSdkVersion: 35,
          buildToolsVersion: '35.0.0',
          ndkVersion: '27.1.12297006',
          useLegacyPackaging: true,
          enableProguardInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          extraProguardRules: [
            '-keep class org.maplibre.** { *; }',
            '-keep class com.facebook.hermes.unicode.** { *; }',
            '-keep class com.facebook.jni.** { *; }',
            // Expo loads modules / background task consumers by class name
            '-keep class expo.modules.** { *; }',
          ].join('\n'),
        },
      },
    ],
    'expo-task-manager',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Bizo uses your location to measure delivery distance for fuel.',
        locationAlwaysAndWhenInUsePermission:
          'Bizo tracks your route in the background only while a delivery is in progress.',
        isIosBackgroundLocationEnabled: true,
        isAndroidBackgroundLocationEnabled: true,
        isAndroidForegroundServiceEnabled: true,
      },
    ],
  ],
  extra: {
    apiEnv: process.env.APP_ENV ?? 'development',
    eas: {
      projectId:
        process.env.EAS_PROJECT_ID ??
        '00000000-0000-4000-8000-000000000001',
    },
  },
});
