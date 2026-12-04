# Sand Relay release gates

This release candidate compiled successfully in Mac CI and launched on iPhone and iPad simulators; both native screens were inspected. It is **not signed, uploaded to App Store Connect, reviewed, or approved by Apple**. These checks do not establish physical-device gameplay. Keep the remaining gates open until the evidence below exists.

## Package and device gates

- [x] Regenerated the release candidate web bundle and synchronized `ios/SandRelay/Game`; all 13 curated native runtime files match the corresponding `dist` files. Obsolete recordings/source-only assets are absent from that resource list.
- [x] Passed 90 web/game tests and 22 backend tests for the release candidate; results are in `web-tests.txt` and `backend-tests.txt`. Re-run affected checks if source changes before archiving.
- [x] Validated the native project references, plists, scheme, icon, metadata field lengths, workflow YAML, and shell syntax on Windows. See `NATIVE_VALIDATION.md` for the limits of these checks.
- [x] Deployed the updated score-service schema/API; verified the public leaderboard returns valid JSON. The deployment owner also verified authenticated moderator access and rejection of unauthenticated access.
- [x] Ran `sh ios/check-ios.sh` on a GitHub-hosted Mac: unsigned simulator Debug and iOS Release compilation passed. Review the final archive's warnings and privacy report before distribution.
- [x] Launched the actual native app on iPhone 17 Pro Max and iPad Pro 13-inch (M5) simulators and inspected both captured screens. The game renders without a load-error overlay. See `NATIVE_VALIDATION.md` for the exact build and evidence.
- [ ] Complete the device acceptance cases in `ios/TESTFLIGHT.md`, including real pinch gestures, two-thumb controls, iPad rotation, sound, backgrounding, and native HTTPS leaderboard requests.
- [ ] Check online enable/submit/report/hide/delete and offline retry on the actual native app.
- [ ] Verify support/privacy URLs in Safari and from the installed app, and confirm the support mailbox is monitored.
- [ ] Inspect the Xcode archive's privacy report and bundled resources before distribution. Record the commit/source revision, app version, build number, Xcode version, and device results for the released archive.

## Account and listing gates

- [ ] Enroll or use the existing paid Apple Developer account; select its real team, legal provider name, and contact details. Register a unique bundle ID and check name availability. `com.deescproto.sandrelay` is a proposal.
- [ ] Create the App Store Connect record, choose pricing/territories, and complete required agreements and regional declarations. If distributing in the EU, complete trader status accurately. Do not infer a legal status from this source package.
- [ ] Verify the draft copy in `app-store-metadata.json` matches the final game. Add copyright ownership, reviewer contact name/phone, and other account-owned metadata using actual details.
- [ ] Capture genuine screenshots from the final native build for the required iPhone and iPad slots. Show gameplay, controls, and the real interface. Do not label browser mockups as device screenshots. [Apple screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)
- [ ] Complete the age-rating questionnaire using the recommendations below, and complete privacy answers using `PRIVACY.md` after confirming hosting behavior.
- [ ] Review ownership of the final name, art, code, fonts, and sounds. Keep the included font license. A redesigned theme does not itself guarantee trademark clearance or App Review acceptance.
- [ ] Validate/archive/upload, complete internal TestFlight testing, and then submit the chosen build for App Review. Select manual release if the owner wants control of launch timing. No submission or release has been performed by these instructions.

## Recommended age-rating answers

These are recommendations for the planned final game, not an assigned rating. Read every current App Store Connect prompt and compare it with the final audiovisual content.

| Topic | Recommendation and reason |
| --- | --- |
| Cartoon or fantasy violence | Frequent. Sentry drones repeatedly fire energy pulses; the rover can disable them. No blood does not make this answer “None.” |
| Guns or other weapons | Frequent if the questionnaire includes fictional weapons. Pulse emitters are used throughout play, even though no real gun appears. |
| Realistic violence / prolonged graphic violence | None, provided the final game remains stylized machines and energy effects only. |
| Alcohol, tobacco, drugs / profanity / sexual content / medical content | None, provided the final packaged assets and text match the redesign. |
| User-generated content | Yes: players can submit public initials. Filtering, reports, hiding, and moderation must work. |
| Messaging/chat, social feed, shared location, advertising | No for this version. A score table is not a chat system. |
| Unrestricted web access | No: bundled support/privacy pages stay local and external links open the system browser; the game does not provide an open browsing interface. |
| Gambling / simulated gambling / paid loot boxes | None. Random free gameplay drops do not involve stakes or purchases. |
| Contests | Read the current definition against the score-ranking feature. This game has no prizes, paid entry, or scheduled competition; do not represent the leaderboard as a prize contest. |
| Kids Category | Not selected. Do not market the app as Made for Kids without implementing and reviewing the separate requirements. |

Frequent fantasy combat/weapon use can result in **13+ under Apple's current rating system**. Let App Store Connect calculate the actual global and regional ratings; do not promise 4+ or 9+. [Apple rating definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/), [rating workflow](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating)

## Review context

The game must demonstrate lasting entertainment value and polished device behavior. WKWebView is an implementation detail, not a guarantee of approval or automatic rejection. Review still considers functionality, originality, content, privacy, and user-content safeguards. [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)

Apple currently requires Xcode 26+ and the iOS 26 SDK+ for uploaded iOS apps; the project's iOS 16 minimum is compatible with the current deployment-target requirement. Requirements and links checked December 4, 2026. Recheck at upload time. [Apple submission requirements](https://developer.apple.com/support/upcoming-requirements/)
