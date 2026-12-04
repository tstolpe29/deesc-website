# Sand Relay — iOS build and TestFlight

The offline game runs in a SwiftUI/WKWebView container. It supports iPhone and iPad on iOS 16 or later, in portrait and landscape. Sound respects the silent switch. Local best and settings remain on the device; the optional shared leaderboard uses HTTPS. There are no ads, purchases, logins, or third-party SDK dependencies.

**Native compilation and simulator launch passed on a GitHub-hosted Mac.** The unsigned simulator and iOS device builds compiled, and the app launched on iPhone and iPad simulators. Both native screenshots were inspected; see `../release/NATIVE_VALIDATION.md` for the exact source revision, toolchain, and evidence. Physical-device testing, signing, and TestFlight distribution remain release gates. This folder is not a signed app or an uploaded build.

## Project identity

| Setting | Value |
| --- | --- |
| Xcode project | `SandRelay.xcodeproj` |
| Target and shared scheme | `SandRelay` |
| App display name | Sand Relay |
| Proposed bundle identifier | `com.deescproto.sandrelay` |
| Version / build | 1.0 / 1 |
| Minimum OS | iOS / iPadOS 16.0 |
| Signing | Automatic; development team intentionally blank |

The proposed identifier and App Store name have not been registered or checked for availability.

## Build on a Mac

1. Copy the entire project to the Mac. Use a stable Xcode with the iOS SDK required by Apple. As checked December 4, 2026, uploads require **Xcode 26 or later and the iOS 26 SDK or later**. The iOS 16 deployment target remains valid. [Apple SDK requirements](https://developer.apple.com/support/upcoming-requirements/)
2. Open `ios/SandRelay.xcodeproj`. In **Xcode → Settings → Accounts**, add the Apple Developer account. For the **SandRelay** target, select the correct team under **Signing & Capabilities** and register or replace the proposed bundle identifier. A paid Apple Developer Program membership is required for TestFlight/App Store distribution.
3. The bundled `SandRelay/Game` folder is already supplied. After game-source changes, run `node build.mjs` from the project root, or `sh ios/bundle-game.sh`. This rebuilds the web bundle and synchronizes the native resources. Node.js is only needed for rebuilding, never by the installed app.
4. From the project root, run `sh ios/check-ios.sh`. It validates native plists and compiles Debug for the simulator and Release for iOS with signing disabled. It does not launch a simulator, use an account, upload a build, or prove device behavior.
5. Select an iPhone simulator and press Run. Then run on a connected iPhone and iPad using the chosen signing team. Complete the device checks below.

The unsigned checks are reproducible directly:

```sh
xcodebuild -project ios/SandRelay.xcodeproj -scheme SandRelay \
  -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath ios/build/Simulator CODE_SIGNING_ALLOWED=NO build

xcodebuild -project ios/SandRelay.xcodeproj -scheme SandRelay \
  -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' \
  -derivedDataPath ios/build/Device CODE_SIGNING_ALLOWED=NO build
```

## Device acceptance

The supplied `.github/workflows/sand-relay-ios.yml` matches the successful native validation run. It is intended for the DEESC repository, where this native folder is copied to `native/sand-relay/ios`. It uses the GitHub-hosted Intel label `macos-15-intel`, explicitly selecting `/Applications/Xcode_26.3.app/Contents/Developer`. Xcode builds the simulator app for that host and cross-compiles the device app for iOS; the project has no hard-coded simulator architecture. The workflow compiles both targets unsigned and runs `simulator-smoke.sh` on an available iPhone and iPad simulator. It retains build logs, unsigned `.app` ZIPs, and real native launch screenshots for 14 days. There are no signing secrets or App Store Connect calls. A launch screenshot alone is not a completed gameplay/device acceptance test. [GitHub runner image](https://github.com/actions/runner-images/blob/main/images/macos/macos-15-Readme.md), [hosted runner labels](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)

- Complete a run using the D-pad and swipes. Check turns, pulse shots, JAM, pickup effects, collisions, stage transitions, retry, and saved best after relaunch.
- Check the smallest supported iPhone layout and a notched iPhone, plus iPad; rotate during play and while help/the leaderboard is open. No control should overlap the maze or system gesture areas.
- Tap controls rapidly without accidental zoom. Manually pinch in and back out. Test two-thumb direction/PULSE input. Browser emulation is not a substitute for these physical-device checks.
- Check sound on/off, the silent switch, interruptions, lock/unlock, and leaving/returning to the app. The game must pause when backgrounded and not unexpectedly resume behind a dialog.
- Enable shared scores, start a new run, and test the global top five, initials filtering, reporting, hiding a player, and deleting this installation's leaderboard data. Confirm server deletion and that the local identity clears only after successful deletion.
- Try airplane mode and a slow/interrupted connection: local gameplay must continue; online actions need clear errors and usable retry/close controls. Confirm support and privacy links open correctly.
- Inspect VoiceOver labels and focus order in menus and dialogs, Reduce Motion behavior, contrast, and zoom. Do not advertise full VoiceOver gameplay or accessibility support that has not been validated.

## Native leaderboard networking

The bundled page is loaded by `loadFileURL`, with read access limited to its resource folder. It fetches the HTTPS score API from an opaque origin, normally sent as `Origin: null`. The service must allow that origin and handle JSON `OPTIONS` preflight requests and actual/error responses consistently. Credentials/cookies are omitted. Do not use private WebKit settings or broad App Transport Security exceptions. The existing endpoint is retained during the rebrand; its historical hostname is not an app title.

The navigation delegate keeps bundled game/support/privacy pages local. Explicitly tapped external HTTP(S) links open the system browser, and tapped `mailto:` links open the email handler. Scripted external navigation is not opened automatically. The delegate does not filter JavaScript `fetch`. These are source-level observations; successful native network and support-link behavior must be demonstrated on the Mac/device. [Apple navigation delegate](https://developer.apple.com/documentation/webkit/wknavigationdelegate), [CORS rules](https://fetch.spec.whatwg.org/#http-responses)

## Archive and TestFlight

1. In App Store Connect, create an iOS app record using the registered bundle identifier, available name **Sand Relay**, primary language English (U.S.), and a unique SKU such as `sand-relay-ios`. Choose the real legal developer/provider identity; none has been invented in this package.
2. Select **Any iOS Device (arm64)** and **Product → Archive**. The shared SandRelay scheme archives Release. For a command-line archive after signing is configured, run:

```sh
xcodebuild -project ios/SandRelay.xcodeproj -scheme SandRelay \
  -configuration Release -destination 'generic/platform=iOS' \
  -archivePath ios/build/SandRelay.xcarchive archive
```

3. In Organizer validate the archive, then **Distribute App → App Store Connect**. Review signing and privacy output before upload. Increment the build number for every later upload. [Apple upload instructions](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds/)
4. After processing, assign the build to an internal TestFlight group and install it on physical devices. External testers require beta information and Apple's beta review. Passing TestFlight review does not guarantee App Store approval. [TestFlight overview](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/)

`ITSAppUsesNonExemptEncryption` is false because this app uses system HTTPS and implements no custom encryption. Reassess that answer if encryption functionality changes. The privacy manifest is included in Resources; App Store Connect privacy answers must also be completed separately.

## Submission materials

Use `../release/app-store-metadata.json` for draft listing copy and review notes, `../release/PRIVACY.md` for the disclosure mapping, and `../release/RELEASE_CHECKLIST.md` for remaining gates and rating recommendations. Verify their facts against the final built app before submission.

Planned public URLs:

- Game: https://deescproto.com/sand-relay/
- Support: https://deescproto.com/sand-relay/support.html
- Privacy: https://deescproto.com/sand-relay/privacy.html
- Existing published support contact: thomasstolpe424@gmail.com

The support email was verified in the existing DEESC website source. The final public pages must be reachable before review.
