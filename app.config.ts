import {existsSync} from 'fs';
import {join} from 'path';
import {ExpoConfig, ConfigContext} from 'expo/config';
import {
  ConfigPlugin,
  withAppBuildGradle,
  withGradleProperties,
  withPodfile,
} from 'expo/config-plugins';

// Firebase config for push notifications (FCM). Download it from the Firebase
// console (Android app com.squarecod.bizorider) and place it in the project root.
// Without it the app still builds, but cannot receive pushes while closed.
const GOOGLE_SERVICES_FILE = './google-services.json';
const hasGoogleServices = existsSync(join(__dirname, GOOGLE_SERVICES_FILE));

const FMT_CXX17_MARKER = '# bizo: fmt-cxx17';
const FMT_CXX17_RUBY = `
    ${FMT_CXX17_MARKER}
    # fmt 11.0.2 (bundled with React Native 0.81) fails to compile in C++20 with the
    # Clang in Xcode 26.4+ ("call to consteval function ... is not a constant expression").
    # Building just the fmt pod as C++17 avoids the consteval code path.
    installer.pods_project.targets.each do |target|
      next unless target.name == 'fmt'
      target.build_configurations.each do |build_config|
        build_config.build_settings['CLANG_CXX_LANGUAGE_STANDARD'] = 'c++17'
      end
    end`;

const withFmtCxx17: ConfigPlugin = cfg =>
  withPodfile(cfg, mod => {
    if (!mod.modResults.contents.includes(FMT_CXX17_MARKER)) {
      mod.modResults.contents = mod.modResults.contents.replace(
        // Must run after react_native_post_install, which sets C++20 on every pod.
        /(react_native_post_install\([\s\S]*?\n\s*\))/,
        `$1\n${FMT_CXX17_RUBY}`,
      );
    }
    return mod;
  });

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

const NO_SCANNER_MARKER = '// bizo: release-without-dev-launcher-scanner';
const NO_SCANNER_GRADLE = `

${NO_SCANNER_MARKER}
// expo-dev-launcher (expo-dev-client) depends on ML Kit barcode scanning for its
// debug-only QR scanner. Release builds never use it, but its native libs and
// model files add ~4.5 MB, so drop them from release dependency graphs.
configurations.configureEach { conf ->
    if (conf.name.toLowerCase().contains('release')) {
        conf.exclude group: 'com.google.mlkit'
        conf.exclude group: 'com.google.android.gms', module: 'play-services-code-scanner'
    }
}
`;

const withReleaseWithoutDevScanner: ConfigPlugin = cfg =>
  withAppBuildGradle(cfg, mod => {
    if (!mod.modResults.contents.includes(NO_SCANNER_MARKER)) {
      mod.modResults.contents += NO_SCANNER_GRADLE;
    }
    return mod;
  });

export default ({config}: ConfigContext): ExpoConfig =>
  withReleaseWithoutDevScanner(withFmtCxx17(withDeviceAbisOnly({
  ...config,
  name: 'Bizo',
  slug: 'bizo-rider',
  version: '1.0.4',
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
    buildNumber: '5',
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
    ...(hasGoogleServices ? {googleServicesFile: GOOGLE_SERVICES_FILE} : {}),
    versionCode: 5,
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
        // Pushes without a channel_id use the high-importance "jobs" channel.
        defaultChannel: 'jobs',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission:
          'Bizo needs photo access for profile and proof of delivery.',
        cameraPermission:
          'Bizo needs camera access for profile and proof of delivery.',
        // Photos only; don't request RECORD_AUDIO / microphone access.
        microphonePermission: false,
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          // SDK / NDK / Kotlin versions come from Expo SDK 54 defaults.
          // Compressed native libs keep the APK smaller (RN 0.81 libs are 16 KB aligned).
          useLegacyPackaging: true,
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          extraProguardRules: [
            '-keep class org.maplibre.** { *; }',
            '-keep class com.facebook.hermes.unicode.** { *; }',
            '-keep class com.facebook.jni.** { *; }',
            // Expo loads modules / background task consumers by class name (dev tools excluded)
            '-keep class !expo.modules.devlauncher.**,!expo.modules.devmenu.**,expo.modules.** { *; }',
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
})));
