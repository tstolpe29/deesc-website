# Native validation record

Sand Relay compiled successfully for the iOS simulator and iOS devices, then launched successfully on iPhone and iPad simulators. Both captured native screens were inspected and showed the game, with no error overlay. This validates native compilation and launch; it does not establish physical-device gameplay or App Store approval.

## Verified build

| Item | Evidence |
| --- | --- |
| App | Sand Relay 1.0 (1) |
| Bundled web version | `605fbf6ca59c` |
| Native source revision | `c48d2a26457c44f317c6220248d57e56b37b0628` |
| Successful CI run | [47417769141](https://github.com/tstolpe29/deesc-website/actions/runs/47417769141) |
| Toolchain | GitHub-hosted `macos-15-intel`, Xcode 26.3 |
| Build configurations | Simulator Debug and iOS device Release; signing disabled |
| Artifact | `sand-relay-native-3`, ID `15887760188` |
| Verification date | December 4, 2026 |

`native-build.log` contains two successful build results. The only reported warnings concern skipped App Intents metadata extraction because the app has no App Intents dependency. No App Intents feature is claimed or required by this game.

Both app ZIPs were inspected: version/build are 1.0 (1), the privacy manifest is present, all 13 bundled game-resource files match the recorded source revision, and no `_CodeSignature` is present. These are **unsigned `.app` bundles**, not a signed IPA or a TestFlight upload.

## Inspected native launch screens

| Simulator | Screenshot | Observed result |
| --- | --- | --- |
| iPhone 17 Pro Max | `iPhone-native-launch.png`, 1320 × 2868 | Ready-to-play screen renders; phone controls and footer links are visible; no load-error overlay. |
| iPad Pro 13-inch (M5) | `iPad-native-launch.png`, 2064 × 2752 | Ready-to-play screen renders with the tablet layout; no load-error overlay. |

The full evidence is delivered in the sibling `Sand-Relay-Native-Validation` folder: screenshots, build/smoke logs, toolchain/device records, and unsigned app ZIPs. GitHub also retains the uploaded artifact for 14 days. These are actual simulator captures, not browser mockups. They have not been selected or submitted as App Store listing screenshots.

## Supporting checks

- Windows source validation parsed the Xcode project (26 objects), checked source/resource references and shared scheme IDs, and parsed the information/privacy plists and asset catalogs.
- The original app icon is an opaque RGB 1024 × 1024 PNG. Listing fields fit Apple's documented limits. Workflow YAML and native shell syntax passed validation.
- All 13 curated native runtime files matched their `dist` counterparts byte for byte.
- Web/game tests: **90 passed**. Backend tests: **22 passed**. Raw results are in `web-tests.txt` and `backend-tests.txt`.
- The deployed public leaderboard returned valid JSON. Production checks accepted `Origin: null` registration/deletion and rejected an invalid origin; this validates the service response, not a real WKWebView network interaction. Web browser acceptance is recorded separately in `WEB_VALIDATION.txt`.

## Remaining release gates

Physical iPhone/iPad gameplay, two-thumb and pinch gestures, interruptions, accessibility, actual native leaderboard interactions, and offline recovery still require device acceptance. No signing, App Store Connect upload, TestFlight distribution, or App Review has occurred.

The supplied workflow matches the successful Xcode 26.3 validation run. No native build or simulator launch failure was observed in that run.
