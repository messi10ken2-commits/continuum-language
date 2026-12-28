# Continuum Android and Google Play release

Status: initial **QA-only** Android integration, separate from production. The Capacitor version and package lock are pinned. The application ID `com.continuum.language` is provisional until confirmed available in Play Console. Do not register another ID or rotate a signing key without recording the existing console state first.

## Review build

From a fresh repository checkout (Node version in .node-version, JDK 21, Android SDK 36). Enable CONTINUUM_ANDROID_ENABLED=true only on the isolated QA backend running the matching server revision. Keep production unchanged.

```sh
npm ci
export CONTINUUM_API_ORIGIN=https://your-qa-backend.example
export CONTINUUM_ANDROID_VERSION_NAME=1.0.0
export CONTINUUM_ANDROID_VERSION_CODE=1
npm run android:sync
cd android
./gradlew :app:assembleDebug :app:bundleRelease
```

The debug APK enables device smoke tests and the unsigned AAB validates packaging. The generated project, upload keys and Google credentials must not be checked into the repository. The Play release requires a separately reviewed production configuration, an upload key owned by Continuum, Play App Signing, increasing versionCode, and a signed AAB. Do not use the debug key as the upload key. The GitHub Actions job validates compilation without publishing binaries. SDK command-line tools are provisioned with a pinned Google download and published SHA-256 when missing.

The review build includes read-only Google Play Billing 9.1.0 restoration. The restore button appears only on Android when the isolated authenticated sandbox endpoint reports configured Google verification. Tokens must match the Continuum account, and server-side verification rejects non-test purchases. The adapter cannot initiate a purchase. Six local tests cover ownership, pending states, server rejection, disabled configuration, concurrent calls and account changes. Real Play license-tester recovery and native compilation still require evidence. See [listing and declarations draft](PLAY-CONSOLE-DRAFT.md).

## Release gates (shared with iOS)

- Base both applications on the reviewed next release commit after age-safety, payment and World decisions are settled. The Android preview does not activate under-18 registrations or change age rules. Retest all strict age routes, account recovery, parental consent, account deletion and abuse reporting.
- Confirm an owner Play Console account, registered package ID, country availability, public developer identity and contact info. Do not represent Continuum as an incorporated organization without supporting registration. Confirm registration and device/identity verification with owner.
- Complete Data safety, privacy policy, external account deletion URL, app access/reviewer instructions, content rating, target audience and ads disclosures based on actual app behavior. Do not declare data practices from assumptions. Use original Continuum icon, store copy and real Android screenshots.
- Test purchases separately: existing Google purchase-token verifier accepts only test purchases in isolated staging. Integrate current Play Billing native SDK, product/base plan IDs, localized pricing and eligible offers, server token ownership, idempotent acknowledgement, subscriptions reconciliation and revocations before paid Android launch. Existing Premium plans should share verified account entitlement with iOS and web. No Apple purchase UI is exposed on Android. The first closed test must not offer live digital checkout through Stripe.
- Teacher payments are separate from digital Premium. Keep current sales gates. Confirm the 1:1 live, non-replayable lesson model and Play policy eligibility before enabling Stripe lessons on Android. Keep tax/refund/teacher verification gates intact.
- Real Android device: confirm install/login/logout, encrypted session persistence and clearing, Android WebView permissions, voice recording/playback/interruption, local notifications, keyboard/back navigation, deep links, embedded videos and native API requests. FCM remote push, OS audio focus behavior, verified HTTPS App Links, native Play subscription purchase flow and performance are pending. Test safe area on Android 16 and 16 KB page-size compatibility for any native libraries.
- Check actual Android phones for 3D World performance, localization and accessible UI. Do not claim desktop or iOS evidence as Android device proof.
- Run internal test, then eligible closed test (new personal accounts require 12 opted-in testers for a continuous 14 days before applying for production access). Keep tester names/email private, record real feedback. Submit for review and coordinate a staged publication once release checks pass. Apple and Google reviews run independently.

Official references:
- https://support.google.com/googleplay/android-developer/answer/11926878
- https://support.google.com/googleplay/android-developer/answer/14151465
- https://support.google.com/googleplay/android-developer/answer/14316361
- https://support.google.com/googleplay/android-developer/answer/10281818
- https://support.google.com/googleplay/android-developer/answer/13327111

The Android CI workflow also attempts a disposable API 36 emulator offline-shell smoke test when KVM access is available. It checks the actual app WebView's local origin, Capacitor Android platform and rendered controls. A KVM skip is explicitly recorded and does not establish emulator evidence. This test cannot log in against the placeholder backend, test real purchases, establish phone performance, or satisfy Google device verification.
