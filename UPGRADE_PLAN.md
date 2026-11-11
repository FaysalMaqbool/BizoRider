# Bizo Rider: cleanup and Expo SDK 54 upgrade plan

Current: Expo SDK 52, React Native 0.76.5, React 18.3, legacy architecture (`newArchEnabled: false`).
Target: Expo SDK 54, React Native 0.81, React 19.1.

Do this on a git branch. The folder is not a git repo yet, so start with:

```bash
git init && git add -A && git commit -m "Baseline before cleanup and SDK 54 upgrade"
```

## Phase 1: Cleanup (low risk, do first)

### Delete legacy code (nothing in `src/` imports it)
- `server/` (old API constants pointing at `managerapi.app.bizo.squarecod.com`)
- `routes/`, `values/`, `sizeHelper/` (top level; `src/utils/sizeHelper.ts` is the one in use)
- `Gemfile` (React Native CLI template leftover; not used by Expo)
- `bugreport-sdk_gphone64_arm64-...zip` (19 MB emulator bug report)

### Delete unused images in `assets/` (not referenced anywhere)
`Finexcloud-logo.png`, `ad1.png`, `ad3.png`, `appicon.png`, `banodami.png`, `bill.png`,
`dashboard.png`, `gift.jpg`, `login-btn-bg.png`, `login-top-bg.png`, `main-logo.png`,
`not_found.jpg`, `nulgraph.jpg`, `terms.png`, `white-logo.png`, `white-logo.svg`.

Also unused fonts in `assets/fonts/`: everything except NotoSans-Bold/Regular/SBold and
ProximaNova-Regular/Semibold. Feather.ttf and Ionicons.ttf are no longer loaded (icons are SVG in
`src/components/icons.tsx`).

### Remove unused dependencies
```bash
npm uninstall lodash @types/lodash prop-types react-native-app-intro-slider react-native-indicators @react-native-community/netinfo @expo/vector-icons
```
If no `.svg` file is imported (none is today), also remove `react-native-svg-transformer`,
the transformer block in `metro.config.js` and the `*.svg` declaration in `src/types/modules.d.ts`.

### Pick one package manager
Both `package-lock.json` and `yarn.lock` exist. Keep one (npm is used by the scripts) and delete the other.

### Fix stale docs/config
- Replace `README.md` (React Native template) with real setup/build notes.
- `.env.example` mentions a Google Maps key for `com.squarecod.foodorider`; the app uses MapLibre. Remove or update it.
- `eas.json` / `app.config.ts`: set a real `EAS_PROJECT_ID` (current fallback is a placeholder).
- Android release builds are signed with `debug.keystore`. Use EAS credentials or a real upload keystore.

### Code-level
- Earnings are a placeholder (5% of order value; TODO in `src/utils/earnings.ts`). Needs a real API.
- Two HTTP layers: RTK Query (`features/api/apiSlice.ts`) and an axios client (`services/apiClient.ts`). Converge on RTK Query with an axios base query, or drop axios for `fetch`.
- Run `npx expo-doctor` and `npm run lint` and fix what they report.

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
