# App Store preparation — not submission approval

Initial build audit: 2026-10-26 against `ad8fdbc` and the existing simulator build.
Account-release status updated 2026-10-27 for `ab7fb3c`; the verified web/API
rollout is recorded separately below. FIG planning stays in its own repository.
Web and Expo configuration rechecked on 2026-12-20. No Apple enrollment, new
paid service, signed-device acceptance or M4 training is claimed.

## Build and configuration checks

`ios-store` is a separate explicit Release/device/store profile with production
environment selection. `preview` remains ad hoc/internal; `ios-simulator` remains
simulator-only. There is no submission profile, automatic upload or invented
App Store Connect ID. All profiles currently share one bundle ID: installing a
different signed variant can replace the app; do not assume parallel installs.

Run the read-only local check from the repository root:

```sh
node scripts/check-ios-store.mjs
# Optional JSON object containing ONLY the three reviewed EXPO_PUBLIC_* variables:
node scripts/check-ios-store.mjs --public-env /outside-repo/reviewed-public-only.json
node --test tests/ios-store-preflight.test.mjs
```

No `.env` is loaded, network request sent, secret value printed or build started.
Exit 1 means configuration inputs are missing/invalid; exit 2 means configuration
is valid but the release gates below remain open. This command never grants
permission to submit. The public key check validates format/role, not authenticity.
Verify current project/environment values independently before a real build.
On 2026-12-20 the offline check passed with the three local public values.
EAS preview matched all three. After confirming both production scopes were
empty and receiving maintainer approval, the project production environment
received only the reviewed API origin, Supabase URL and public anonymous key.
Readback from preview and production matched all three values and passed the
profile check. No private keys, account variables or native feature gates
changed. Repeat readback before signing. No EAS build was started.
Changing a reviewed endpoint/project requires explicit re-review of the checker.
Skipped signing, custom workflows/prebuild commands/archive paths and a changed
email callback scheme also require review; valid Release flags alone are insufficient.

## TestFlight rehearsal (2026-12-21)

`ios-testflight` inherits `ios-store`'s signed device Release configuration, remote
build number and reviewed production services. Its only changes are two public
iOS build flags for native signup and deletion. They have no effect on ordinary
store, preview, simulator or development builds. A TestFlight upload is a store
binary. Do not select this beta for public release before the gates below pass.
Use dedicated synthetic identities only. The actual API is live and a completed
deletion cannot be undone. Do not test with a personal account.

1. On the exact reviewed commit, run `node scripts/check-ios-store.mjs --testflight --public-env <file>`.
   Use the three independently read public values only. Expect exit 2 with
   `configurationValid: true`. Exit 1 blocks the rehearsal. This never builds.
2. In `apps/mobile`, use `npx eas-cli@latest config -p ios -e ios-testflight`
   and the same command for `ios-store`. Check owner, bundle ID, production
   endpoints, `distribution: store`, Release, simulator false, both gates on only
   for beta, and no custom scripts. Keep key values out of logs and screenshots.
3. Enroll the actual account holder, resolve signing rights, match the explicit
   App ID and App Store Connect record, confirm export compliance and recheck
   free quota. Only then build from the reviewed commit with
   `npx eas-cli@latest build --platform ios --profile ios-testflight`.
   No automatic submission, billing upgrade, certificate revocation or public link.
4. Match build ID, project, Team, commit, version and the app's numeric Apple ID.
   Use `npx eas-cli@latest submit -p ios --id <verified-build-id>` interactively
   with the authorized team. Wait for processing. Start with the owner's internal
   group, verify [the phone matrix](MOBILE_ACCEPTANCE.md), then provide beta
   review notes, a working isolated review account and contact information before
   requesting external review. A friend should have a tester invitation, never
   access to the developer team's credentials or App Store Connect.

The mobile npm lock pins minimatch 11.0.19 only underneath
`@expo/fingerprint@0.22.0`. Reassess when updating Expo. Compare both platform
fingerprints and repeat bundle and iOS compilation checks when removing the
override. The iOS dependency preparation pins React Native 0.88.2. Its changed
Ruby utility adds pod optimisation settings. Its download and checksum paths
are unchanged. [Expo Build profiles](https://docs.expo.dev/eas/json/),
[Expo Submit](https://docs.expo.dev/submit/ios/),
[Apple beta testing](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/).

## Remaining gates and free work queue

| Gate | Actual state and next bounded change | Evidence required |
| --- | --- | --- |
| Native account lifecycle | Sign in with a password. The app opens web recovery and, when native registration is off, web registration. See the [handoff plan](MOBILE_EMAIL_AUTH.md). | Outside the explicit beta, keep native registration off pending signed-device checks of email links, secure randomness, PKCE, cold/warm starts, replay, cancellation and existing-account protection. |
| Account deletion | Production web/API enabled after reviewed migrations, real synthetic hosted acceptance and cleanup; see [release evidence](ACCOUNT_RELEASE.md#production-rollout-evidence--2026-10-27). New mobile deletion independently requires default-off `EXPO_PUBLIC_MOBILE_ACCOUNT_DELETION=true`; prior confirmed intents/receipts retain recovery. | Hosted HTTP/Auth/Storage and earlier local browser checks are separate from native acceptance. Keep the mobile gate off until signed-device deletion, storage, cold restart and recovery pass. Never delete real users for release tests |
| Support | Bilingual `/support` with explicit language and mobile login/settings links are implemented. Maintainer confirmed `townzc1@gmail.com` for public contact. | Local browser/Expo web checks passed; both production page languages returned 200 with the expected contact on 2026-10-27. Signed-device link opening remains unrun |
| Privacy | Public bilingual `/privacy`, web auth/settings entries and mobile sign-in/settings links are implemented; links preserve the selected language and send no account data. Reviewed API binding does not establish processor/retention terms; see [disclosure preparation](PRIVACY_DISCLOSURE.md). | Four synthetic Expo web link checks (Chinese/English × sign-in/settings) passed; signed-device opening and final provider disclosures remain unverified. A policy page alone does not complete AI-recipient or deletion requirements |
| AI permission | Web/mobile opt-in now displays a reviewed API origin and configured model; changed recipient/data policy requires renewal across chat, review and legacy plan generation. Unknown recipients and stale requests fail closed. | [Exact staged rollout and evidence](AI_RECIPIENT_CONSENT.md), no automatic replay, signed-device consent/revoke and code/payload/disclosure agreement. A public binding token is not proof of a click or a provider retention promise |
| Privacy labels | Draft inventory below; SDK manifests do not cover server processing. | Complete app + processor/logging/backup inventory, linked-data and tracking assessment |
| Export compliance | `ITSAppUsesNonExemptEncryption` is unset. Assess actual cryptography/SDKs and applicable exemption before answering. | Reviewed declaration and any required documentation; do not set a value just to silence EAS |
| Store metadata | Bilingual draft, support and public privacy pages exist; signed-build screenshots, rating questionnaire, final Store form entries and review account remain missing. | Screenshots from the actual signed build; final disclosure review, synthetic reviewer account and reproducible steps |
| Signed device | Simulator compilation and Expo Go evidence exist; standalone installation matrix is unrun. | [IOS_BUILD gates](IOS_BUILD.md#independent-installation-gate), artifact/source/signing identity and iPhone observations |
| Store distribution | Apple membership and App Store Connect record are absent. No signing or submission attempted. | Maintainer enrollment when ready; registered App ID, valid profile/certificate, reviewed quota/environment |
| Mainland availability | Existing website filing is not proof of APP filing or AI application paperwork. | Verify relevant APP/AI requirements and filed identity before selecting mainland availability |

Email/password login does not itself require Sign in with Apple. Keep the
external signup link limited to pre-release use. [Apple's account deletion
FAQ](https://developer.apple.com/support/offering-account-deletion-in-your-app/)
explicitly flags sending users to the default browser to register. Before
submission, verify native signup and in-app deletion in the actual signed
candidate with both gates enabled. Reviewers need a working demo account or
full demo under the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).
Keep real credentials and user data out of this file and public PRs.

### Current free preparation and remaining activation gates

- Web password recovery is deployed. Actual local Next/GoTrue/SMTP-capture/browser
  tests cover new-tab PKCE, verified identity, password update and preserved B
  login while recovering A. Captured local mail does not prove public delivery.
- Production web/API deletion is enabled, with a
  one-hour write receipt, completion-only verification after expiry, avatar API
  cleanup and owner fences. Reviewed backup/restore, three migrations, approved
  server-only configuration, isolated hosted acceptance and cleanup passed before
  exact-deployment promotion. New mobile
  initiation has its own default-off build gate; prior owner-bound intent/receipt
  recovery remains usable even when it is off. See
  [account release evidence and native gates](ACCOUNT_RELEASE.md); no real-user
  deletion or hosted browser/native interaction was part of that runner.
- Native registration/callback code is behind an off-by-default build flag. Slow
  local storage now preserves the original cold-start URL. Verify the callback
  and secure crypto on a signed device before enabling.
- The 2026-12-20 maintainer authorization superseded the October SMTP hold.
  Production Supabase now uses a restricted Resend sender under the dedicated
  authentication subdomain. A separate Gmail test alias received the signup
  confirmation. The default recovery message triggered a warning. We stopped,
  added a monitoring DMARC policy for that subdomain and updated both templates
  without changing the verification link. The new recovery message reached the
  inbox and the link, password update and fresh login succeeded. This sample
  cannot establish delivery rates or native callback behavior.
- AI recipient readback, client/enforcement deployment and six bounded production
  refusal probes are recorded in [the rollout evidence](AI_RECIPIENT_CONSENT.md).
  Verify processor terms, allowed data scope, logging and backup retention before
  final Store disclosures; the probes are not signed-device or positive-model acceptance.
  Historical migration backups and exported copies are not instantaneously
  erased by online account deletion; no unverified retention period is promised.
- Apple membership/signing and a standalone phone acceptance remain later gates.
  No paid enrollment, signed IPA, App Store submission or M4 training ran here.

Apple enrollment is not needed to finish these code, local-test and disclosure
tasks. Request it when the free checks and reviewed build configuration are ready
for a signed iPhone build. See [email delivery](ACCOUNT_RELEASE.md#email-delivery)
for the hosted checks and remaining mailbox coverage. Keep credentials out of
public chat, issues and source control.

## Data inventory draft

This is a source audit for preparing disclosures, not the finished privacy policy
or App Store privacy questionnaire. Provider contracts and live logging/retention
settings have not been audited here.

| Data | Observed path / purpose | Disclosure work |
| --- | --- | --- |
| Email, account ID, auth session | `apps/mobile/src/lib/supabase.ts`, `session.tsx`; sign-in/refresh, account-owned API requests | Supabase authentication; sessions currently persist through AsyncStorage; do not claim encrypted application storage |
| Workout/body/food/goals | `packages/core/src/model-data.ts`, mobile API/outbox and shared server tools | Identify Fitness/Health/User Content categories and linkage; server data remains separate from chat history |
| Chat, drafts, sources, proposals | `coach-history.ts`, `coach-history-context.tsx` and web history services | Distinguish local unsent drafts from synced chats and selected model context; chat deletion is not account-data deletion |
| AI context | `MODEL_DATA`, coach consent and `src/services/ai/config.ts` | Explicit field allowlist; disclose actual recipient/configuration and purposes; six turns is a context window, not a retention limit |
| Device-local preferences/queue | Locale and SQLite outbox, `outbox-store.ts` | Offline pending state, logout/account switching and deletion behavior need signed-device verification |
| Infrastructure diagnostics | Hosting/auth/model providers and app timing/error paths | Verify identifiers, IP/log fields, retention and subprocessors before privacy answers; no unsupported "no collection" claim |

## Latest inspected unsigned simulator artifact

On 2026-10-28, [CI run 40675351127](https://github.com/Townzc/liftcut-tracker/actions/runs/40675351127)
produced and inspected the unsigned simulator archive for
[#208](https://github.com/Townzc/liftcut-tracker/pull/208), source PR merge
`973df0abf323123c0d67d73a5facd9ac16c3dfa7`. The release owner downloaded the
archive, recomputed its inventory and verified exact equality with the CI JSON.
Archive size: 22,821,554 bytes; SHA-256:
`d829d46b39a72c62365a5b6ba06d72d0be7eb34298669ad1e017eb90ff9e901d`.
All 11 #208 PR checks passed; its later merge/deployment is recorded separately
in the recipient rollout evidence. An earlier #202 inventory attempt failed on an Expo URI
scheme; the corrected successful run superseded that historical failure.
This verifies compilation and inventory for the stated source, not later release
sources or signed-device acceptance.

- Bundle `com.liftcuttracker.app`, version 0.1.0/build 1, platform iPhoneSimulator,
  minimum OS 16.4; no device provisioning profile. The archive declares the
  `liftcut`, `exp+liftcut` and bundle-ID URL schemes.
- ATS blocks arbitrary HTTP and permits local networking. No `NS*UsageDescription`
  entries were present. This does not prove the absence of every permission/API.
- Fifteen `PrivacyInfo.xcprivacy` files include app/RN/Expo/AsyncStorage declarations
  for UserDefaults, FileTimestamp, SystemBootTime and DiskSpace required-reason APIs.
  Empty SDK collected-data arrays do not describe LiftCut's server data handling.
- Encryption declaration is absent. The inventory does not execute native
  code or verify signing. Repeat against the final artifact and complete the
  independent signed-phone matrix before submission.

## Draft store copy and screenshot plan

Not uploaded. Reconcile all claims against the eventual signed release.

| Field | English draft | 简体中文草稿 |
| --- | --- | --- |
| Name | LiftCut | LiftCut |
| Subtitle | Record, confirm, keep control | 记录训练，确认每一次改变 |
| Description | Keep your workout records in one conversation. Review proposed changes, confirm what you completed, and correct a saved set with its source intact. Pending sync stays visible when the connection drops. | 在一段对话里整理训练记录. 先查看修改，再确认实际完成的内容；更正时保留来源. 网络中断时，待同步状态清晰可见. |

Capture actual screens in each language: today's training with unknown values;
an unconfirmed proposal; a confirmed receipt with source; a correction preview;
and pending sync. Use synthetic data; keep kg/cm/RPE abbreviations. Do not label
Expo Go screenshots as standalone-app evidence or advertise an on-device M4 model.

Review-note draft: sign in using the privately supplied synthetic reviewer
account; choose its prepared workout; inspect a proposal before confirming;
verify a receipt and same-record correction. Explain offline pending state and
how to reach privacy and the available account-deletion entry. Provide final working
steps and credentials in App Store Connect only after release testing.

## Official references checked

- [EAS profile schema](https://docs.expo.dev/eas/json/) and [iOS submission](https://docs.expo.dev/submit/ios/).
- [Apple account deletion](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion).
- [Review guidelines](https://developer.apple.com/app-store/review/guidelines/) and [privacy details](https://developer.apple.com/app-store/app-privacy-details/).
- [Privacy manifests](https://docs.expo.dev/guides/apple-privacy/) and [export compliance](https://developer.apple.com/help/app-store-connect/manage-app-information/overview-of-export-compliance/).
