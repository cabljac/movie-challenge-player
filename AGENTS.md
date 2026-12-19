# Movie Challenge Player

Offline kiosk video player for Android tablets (generic Android and Amazon Fire OS 7+). Open source (MIT). APKs ship through GitHub Releases (`pnpm release`), never app stores. User docs live in `docs/`; keep them and `CHANGELOG.md` in step with behaviour changes. Unofficial: the "Unofficial app" badge must stay on every public screen.

## Stack

- Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 (strict). No Expo Router: `App.tsx` holds a small screen state machine (`guide | home | confirm | play | thanks | settings`).
- `expo-video`, `expo-file-system` (object API: `File`, `Directory`, `Paths`), `expo-document-picker`, `expo-keep-awake`, AsyncStorage.
- Expo APIs change every SDK. Check types in `node_modules/<pkg>/build/*.d.ts` or `https://docs.expo.dev/versions/v58.0.0/` before using one. Do not trust memory.

## Layout

| Path                   | Contents                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `App.tsx`              | Root: config load/save, screen state, back/AppState handling, PIN routing                     |
| `src/config.ts`        | Types, defaults, `normalise`, `textOn`, `isHex`                                               |
| `src/storage.ts`       | Load/save config in AsyncStorage                                                              |
| `src/pinGuard.ts`      | `checkPin` and lockout state                                                                  |
| `src/files.ts`         | Import/remove/check files in app storage                                                      |
| `src/screens/*`        | `Guide`, `Home`, `Confirm`, `Player`, `Thanks`, `Settings`                                    |
| `src/components/*`     | `PinModal`, shared UI (`Btn`, `Field`, `Toggle`, `Section`, `TitleButton`, `UnofficialBadge`) |
| `__tests__/`           | Jest tests, mirroring `src/` paths                                                            |
| `.maestro/`            | Maestro E2E flows run against the release APK on the tablet emulator                          |
| `scripts/`, `plugins/` | Build, signing, emulator and E2E scripts; Expo config plugins                                 |

## Commands

```bash
pnpm check        # lint + typecheck + format:check + test. Must pass before any commit.
pnpm test <path>  # one test file
pnpm format       # prettier --write
pnpm android      # expo run:android (debug build on emulator/device)
pnpm build:apk    # signed release APK in dist/ (run pnpm setup:signing once first)
pnpm emulator:tablet  # create/boot the Pixel Tablet emulator (emulator-5580)
pnpm e2e [flow]   # install dist APK and run Maestro flows in .maestro/
pnpm verify       # check + build:apk + emulator:tablet + e2e
```

`ANDROID_HOME=~/Library/Android/sdk`.

## Rules

- pnpm only. pnpm enforces a 7-day `minimumReleaseAge`; never bypass it. Use `~58.0.0`-style ranges if `expo install` asks for a too-new patch.
- Testing Library v14: `render` is async. Always `await render(...)`. Use `test`, not `it`.
- Fix bugs test-first: write a failing test that reproduces the bug, then fix.
- Stable `testID`s are used by Maestro flows. Don't rename existing ones; add new ones as needed.
- UI bugs seen on a device get a Maestro flow that reproduces them. Tag flows that need the soft keyboard shown with `soft-keyboard`.
- No `any` casts. JSDoc on exported symbols. Comments only for constraints the code can't state.
- Never use em dashes in new text.
- Never edit generated `android/` or `ios/`. Configure native behaviour in `app.json`.
