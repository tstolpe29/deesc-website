# Sand Relay privacy submission worksheet

Use this with the final native archive and deployed score service. It maps the release candidate's intended data flow to Apple's categories; it does not submit App Store Connect answers or verify hosting configuration. The public policy belongs at https://deescproto.com/sand-relay/privacy.html and must be linked from the app and store listing.

## Collection and choice

New installations default to local-only play. Local best, sound preference, hidden-player choices, and the shared-score preference stay in local storage. Opening TOP 5 requests the public leaderboard. **Enable shared scores** opts into registration starting with the next new run; the game then sends a random run UUID and installation token to the service to validate scores. Publishing a qualifying score remains a separate voluntary action and exposes its three-letter initials and score.

The client creates a random 256-bit installation secret, not a hardware identifier, advertising ID, or fingerprint. It sends that secret over HTTPS for authenticated leaderboard actions; the service derives and stores a SHA-256 actor identifier, not the secret itself. That identifier associates scores and moderation actions with the installation and is included with public leaderboard entries so players can hide that player. It is pseudonymous, not anonymous.

Reporting is separately voluntary: sending a fixed-reason report creates/sends the installation token even if shared scores are disabled. No free-text report field is offered. Requests carry the network information required to deliver them, including an IP address; the score-service application does not persist IP addresses. Hosting/network logs require separate confirmation.

## App Store Connect and native manifest

Answer **Data collected: Yes**. All categories below are declared for **App Functionality**, **linked to the user: Yes**, **tracking: No**. Linking records to an installation/handle is enough to avoid claiming they are unlinked merely because there is no login.

| Apple data category | Data and use |
| --- | --- |
| User ID | Public three-letter initials/player handle; association with the pseudonymous actor identifier. |
| Device ID | Random installation identity and derived actor identifier used to associate submissions, authenticate deletion, and enforce moderation. This is a conservative classification of the app-installation identifier, not a claim that hardware/ad identifiers are collected. |
| Gameplay Content | Submitted score, level, outcome, run duration, ranking information, score timestamp, and associated entry/run identifiers. |
| Product Interaction | Run registration, run UUID, start/submitted status, timestamps, and moderation-block state used for validation/security. |
| Customer Support | Fixed-reason abuse reports, target entry/player and its initials/score snapshot, reporter identifier, report status, and timestamps used to handle complaints. |

The manifest declares these types in `ios/SandRelay/PrivacyInfo.xcprivacy`. It declares no tracking domains and no directly accessed required-reason APIs. This application source does not call UserDefaults or add third-party SDKs; WebKit handles browser storage. Inspect the final Xcode privacy report and any future SDK additions before upload.

These category choices apply Apple's definitions to this implementation; they are not pre-approved by Apple. The service does not sell data or combine it with third-party data for advertising. No App Tracking Transparency prompt is needed for the described nontracking design. [Apple privacy details](https://developer.apple.com/app-store/app-privacy-details/), [manifest categories](https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacycollecteddatatypes/nsprivacycollecteddatatype)

## Retention and deletion

| Record | Intended retention / deletion |
| --- | --- |
| Unsubmitted/submitted run records | Eligible for submission for at most 24 hours; the service bounds the run table at 5,000 records. Expiry cleanup is opportunistic during later requests, so logical expiry is not a guaranteed physical-deletion time. |
| Public top-five entries | Until displaced, deleted by their installation, or removed through moderation. Associated identifiers remain with the entry. |
| Abuse reports | 30-day retention window, with a maximum of 1,000 reports; cleanup occurs on later service requests. Up to five reports per installation per day. |
| Moderation blocks | Up to 90 days from the block, with a maximum of 5,000 blocks. After deletion, a blocked actor's derived identifier can remain until its existing block expires to prevent abuse; no initials, score, or installation secret is retained in that block row. Expiry cleanup is opportunistic. |

**Delete data & disable** authenticates using the local secret. It removes the actor's scores and run records, and reports both made by and about that actor. On success it clears the local installation identity, shared-score preference, and leaderboard cache. A failed network request preserves the identity so the user can retry. A retained moderation block is the limited exception above. Hiding another player changes only the local view and is not a server deletion request.

Deleting/reinstalling the app or clearing its browser storage can lose the local deletion credential. Explain the support route for these cases without promising that a three-letter handle alone proves ownership. Support/privacy contact: **thomasstolpe424@gmail.com**, verified in the existing DEESC website footer. Voluntary support email is handled outside the game; the operator must describe its actual mailbox handling and retention if relevant.

Legacy entries with no actor identifier support entry-only hiding/reporting; a new installation cannot authenticate ownership of them for self-service deletion. Moderation/support must handle those records. Expired-record cleanup uses bounded batches, including up to 100 expired reports/blocks per request, so stored records can remain beyond their logical validity window.

## Final verification before submission

- Confirm the final client sends no registration/installation identifier before enabling shared scores or explicitly sending a report. Verify viewing TOP 5 alone sends no installation secret.
- Confirm production migration, report moderation access, deletion, and expired-record cleanup match the table. Review the retained-block exception in both the UI/policy and the service.
- Confirm hosting/CDN/error logs and any telemetry have matching data handling. Never describe the whole hosting stack as collecting no IP addresses solely because the Worker source does not store them.
- Publish the privacy policy and support page, test links from the native app, and complete the App Store Connect form. The manifest does not populate the entire form automatically.
- Reassess the categories if adding analytics, ads, accounts, new report fields, identifiers, or third-party SDKs.

Policy and disclosure references checked December 4, 2026.
