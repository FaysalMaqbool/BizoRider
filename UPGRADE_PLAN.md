# Bizo Rider: cleanup and Expo SDK 54 upgrade plan

Current: Expo SDK 52, React Native 0.76.5, React 18.3, legacy architecture (`newArchEnabled: false`).
Target: Expo SDK 54, React Native 0.81, React 19.1.

## Phase 1: Cleanup — done

Done (git commits after `Baseline: Bizo Rider 1.0.1 before cleanup`):
- Git repository initialised with a root `.gitignore`.
- Deleted legacy code nothing imported: `server/`, `routes/`, `values/`, top-level `sizeHelper/`, `Gemfile`.
- Moved the 19 MB emulator bug report out of the project (to `~/Downloads`).
- Deleted 16 unused images and 20 unused font files (kept NotoSans Bold/Regular/SBold, ProximaNova Regular/Semibold).
- Removed unused packages: `lodash`, `@types/lodash`, `prop-types`, `react-native-app-intro-slider`,
  `react-native-indicators`, `@expo/vector-icons`, `react-native-svg-transformer` (plus its Metro config and
  the stale `src/types/modules.d.ts`).
  `@react-native-community/netinfo` is **used** by `SplashScreen.tsx` and was kept.
- Kept npm only: deleted `yarn.lock`.
- Rewrote `README.md` and `.env.example` (`APP_ENV`, `EAS_PROJECT_ID`; the Google Maps key was unused).

Still open (needs your input or a design decision):
- Set a real `EAS_PROJECT_ID` (run `eas init`); the fallback in `app.config.ts` is a placeholder.
- Android release builds are signed with `debug.keystore`. Use EAS credentials or a real upload keystore.
- Earnings are a placeholder (5% of order value; TODO in `src/utils/earnings.ts`). Needs a real API.
- Two HTTP layers: RTK Query (`features/api/apiSlice.ts`) and an axios client (`services/apiClient.ts`).
  Converge on one.
- `npm run lint` does nothing useful: there is no ESLint config. Add `eslint-config-expo` (`npx expo lint`) and fix findings.
- `expo-doctor` findings (Nov 2026):
  - `android/` and `ios/` are committed **and** `app.config.ts` holds native settings, so EAS Build ignores
    the config's icon/splash/plugins/ios/android fields. Choose one: git-ignore `android/` + `ios/` and let
    `expo prebuild` generate them (all custom native changes are already mirrored in `app.config.ts`), or keep
    the folders and edit native files directly.
  - `react-native-animatable` (splash screen only) is unmaintained; replace with `Animated` / Reanimated during the SDK 54 upgrade.
  - `react-native` 0.76.5 vs expected 0.76.9 (superseded by the SDK 54 upgrade).

## Phase 2: Upgrade to Expo SDK 54

Prerequisites: Node 20.19+ (LTS, Node 25 is not officially supported), Xcode 16.1+ (Xcode 26 recommended), JDK 17.

Go in one step from 52 to 54, but read the SDK 53 and 54 changelogs (expo.dev/changelog).

```bash
npx expo install expo@^54.0.0
npx expo install --fix
npx expo-doctor
```

### Expected breaking points in this app
| Area | What changes | Action |
|---|---|---|
| React 19 | `react`, `react-test-renderer`, `@types/react` move to 19.1 | `@testing-library/react-native` 13+, fix any `defaultProps` / `forwardRef` warnings |
| New Architecture | Default on since SDK 53. SDK 54 is the **last** SDK where legacy arch is allowed | Try `newArchEnabled: true`. Test MapLibre (`@maplibre/maplibre-react-native` 10.x supports it), SignalR and background location. Fallback: keep `false` for 54 only |
| Android edge-to-edge | Mandatory (targetSdk 36) | Check headers / floating tab bar insets on Android (`useSafeAreaInsets` already used) |
| `expo-build-properties` | Kotlin, NDK, compile/target SDK are managed by SDK 54 | Remove `kotlinVersion`, `ndkVersion`, `compileSdkVersion`, `targetSdkVersion`, `buildToolsVersion` overrides |
| 16 KB page size | RN 0.81 ships 16 KB-aligned native libs | Remove `useLegacyPackaging` and `android.experimental.legacyPageSizeInBytes` workarounds after verifying with `zipalign -c -P 16 -v 4` |
| `expo-localization` patch | `scripts/patch-expo-localization.js` patches v16 for Xcode 26 | Newer `expo-localization` fixes this; delete the script and the `postinstall` hook |
| `expo-file-system` | New API is default; old API under `expo-file-system/legacy` | Not imported directly by app code, so likely nothing to do |
| `expo-notifications` | Push-token / Android channel API tweaks | Re-test `usePushTokenRegistration` and `utils/notifications.ts` |
| `expo-location` + `expo-task-manager` | Background location permission flow | Re-test start/stop of `TRIP_LOCATION_TASK` on Android 14+/iOS |
| React Navigation | v6 works but v7 is recommended with React 19 | Optional: upgrade to v7 (`navigate` no longer goes back to existing screens; use `popTo`) |
| Jest | `jest-expo` 54, `@types/jest` | Update and run `npm test` |
| TypeScript | ~5.9 | `npm run typecheck` |

### After upgrading
```bash
npx expo prebuild --clean
```
Then build iOS and Android, and test login, starting a job, background tracking, completing a job, notifications and maps.

## APK size (already applied in this pass)
- Release APK contains only `arm64-v8a` and `armeabi-v7a` (x86/x86_64 are emulator-only).
- R8 code shrinking and resource shrinking enabled for release.
- Fonts not embedded twice; unused icon fonts no longer bundled.
- For Play Store, upload an **AAB** (`eas build -p android --profile production` does this). Play then serves each device only its own ABI and screen density, which roughly halves the download again.
