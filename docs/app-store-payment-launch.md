# Payment launch: App Store Premium and one-to-one classes

Implementation is default-off. Developer membership approval alone does not enable billing. No live purchase, transfer, payout or bank onboarding is represented as tested by the automated suites.

## Account setup checkpoint (11 December 2026)

The app record is **Continuum: Learn Languages**, with numeric Apple app ID **6845623714** supplied by the Account Holder. The Account Holder reported registering production bundle ID `com.continuum.language` under Team ID `K243P9W6JJ`; verify the app record's Bundle ID before signing/uploading.

The subscription-group screenshot confirms both `com.continuum.premium.monthly` (1 month) and `com.continuum.premium.yearly` (1 year) at Level 1 in Continuum Premium, with English group localization. The Account Holder reports completing USD prices (9.99 monthly / 79.99 yearly), three-day introductory trials and product localization. Both products remain Prepare for Submission; no purchase or review approval is claimed.

Apple's Business page showed both US tax forms Active; a later Account Holder screenshot showed the Paid Apps Agreement Active. Bank processing completion is not independently confirmed. EU trader address verification is deferred: exclude EU countries from initial app and subscription availability. Wise Personal's permission to receive business revenue remains unresolved separately from Apple's bank review.

The `.env.example` public identifiers now match these records, with server and purchase gates still OFF. Real verification credentials and actual device/provider tests remain necessary. The installed development app is not migrated by this checkpoint.

## App Store configuration

The distribution app must use the same bundle identifier as the App Store Connect app record, registered subscriptions and `APPLE_STORE_BUNDLE_ID`. Do not change an installed development app's identifier until the actual App Store record is inspected. `com.continuum.language.dev` is the existing development identifier, not evidence of an approved distribution identifier.

Create one auto-renewable subscription group, with both plans at the same service level:

| Reference / product ID | Duration | Existing intended USD base price | Introductory offer |
| --- | --- | --- | --- |
| `com.continuum.premium.monthly` | 1 month | 9.99 | 3-day free trial, eligible subscribers only |
| `com.continuum.premium.yearly` | 1 year | 79.99 | 3-day free trial, eligible subscribers only |

These are setup targets, not hardcoded customer prices. StoreKit returns each storefront's actual display price, billing period and trial eligibility. Do not claim an introductory offer until Apple returns it. No class ticket is promised by the native subscription offer.

Account Holder must complete the Paid Apps Agreement, tax and banking requirements. The operator must personally review/sign agreements and provide bank/tax information. Create an App Store Server API In-App Purchase key; store its private key through Railway secret settings, never git or chat. Fill the numeric Apple app ID, issuer/key IDs and product allowlist using actual account records.

- Production notification URL: `https://continuum-language-production.up.railway.app/api/billing/apple/notifications`
- Sandbox notification URL: `https://continuum-language-production.up.railway.app/api/billing/apple/notifications/sandbox`
- Notifications version: V2.
- Monthly/yearly products must be available and submitted with the first app version as Apple requires.

### Verification and rollout

1. Isolated Staging: configure Apple credentials, bundle and allowlist; `APPLE_STORE_ENVIRONMENT=Sandbox`, `APPLE_STORE_SERVER_ENABLED=true`, `APPLE_STORE_PURCHASES_ENABLED=true`. Native build must target this Staging API.
2. Production configuration: `APPLE_STORE_ENVIRONMENT=Production`, correct `APPLE_STORE_APP_ID`, `APPLE_STORE_LIVE_APPROVED=true`, and server enabled. Keep `APPLE_STORE_PURCHASES_ENABLED=false` until device tests and store configuration are approved.
3. Reserve explicit Continuum learner UUIDs in `APPLE_STORE_SANDBOX_TESTER_IDS` for TestFlight and App Review. TestFlight/App Review receipts are Sandbox even when the API is production. Only those learner accounts use the Sandbox verifier and Sandbox entitlement; ordinary learners cannot receive Sandbox access. Do not use a paying customer's account as a designated test account.
4. Test initial purchase, eligible and ineligible trial, monthly/yearly switch, cancellation, restore after reinstall, signed-out/account switching, pending approval, offline verification retry, renewal, expiry, refund and both V2 notification URLs. Use Apple Sandbox/TestFlight; local `.storekit` fixtures are not end-to-end evidence.
5. Verify paid production receipts against Production, then enable purchases. Keep a review account on the explicit Sandbox list. Do not distribute a local StoreKit scheme or fixture.

Native transactions remain unfinished until server verification succeeds. Pending/unfinished transactions retry on launch, foreground, network recovery and StoreKit updates. Restore always requires server account ownership. A client success response cannot grant access.

## iOS Premium release candidate checklist (15 December 2026, MYT)

- [x] Account Holder reports confirming subscription cancellation on a TestFlight build in Apple Sandbox. Purchase, unlock, restore and staging TEST delivery were exercised earlier. This does not identify the current TestFlight build number or establish that cancellation was independently observed by the server. A TEST delivery proves reachability, not a subscription state change.
- [x] Ken confirmed on TestFlight that expired membership returns to Free, and subsequently confirmed repurchase/unlock and Restore Purchases after reinstall (15 December 2026, MYT). These are Account Holder device-test confirmations; no production paid receipt, notification-event identity or exact build number is inferred.
- [ ] Final Production-backed candidate: expiry, repurchase and restore were confirmed for the tested Staging-backed app. Repeat the brief purchase/restore check on the final Production-backed signed candidate with the explicitly designated Sandbox review/test learner.
- [ ] Archive the final signed, production-bundle Release candidate. In Organizer upload using **App Store Connect**, not **TestFlight Internal Only**. A build flagged Internal can only be used for internal TestFlight, not App Review. Verify the candidate build number and retest that same build in TestFlight.
- [ ] In App Store Connect verify the agreement/tax/banking state, intended territories, and both products' localization, price/intro offer, review screenshot and Ready for Review status. Add the iOS version, Continuum Premium group, and monthly and yearly products to the **same first submission draft**. Fill in App Review Information and use manual release if public release should remain separately controlled. Do not submit from this checklist.
- [ ] Verify a dedicated review learner can sign in and exercise StoreKit Sandbox purchase and restore with the signed candidate while ordinary users cannot make live purchases prematurely. Allowlisting a user selects Sandbox verification; it does not by itself override a disabled purchase flag. An accessible review flow is a separate readiness check. Keep live purchase gates off during preparation; do not share private keys or demo credentials in Git.

### App Review notes template

The English labels below match source; verify them and the demo account on the exact signed candidate. Enter the demo learner credentials only in App Review Information.

> Sign in using the demo learner account in App Review Information. Open **Account → Membership → View subscription options** to view Continuum Premium and its monthly and yearly Apple subscriptions. Tap **Subscribe with Apple** on the plan you want to test, or **Restore purchases** to restore an existing purchase. **Manage subscription** opens Apple’s subscription-management screen. These transactions use Apple's Sandbox during review. Turning off auto-renew does not end access immediately; Premium access remains available until the current subscription period ends.

Apple references: [TestFlight and App Store distribution](https://developer.apple.com/tutorials/develop-in-swift/test-your-beta-app), [testing subscriptions in TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testing-subscriptions-and-in-app-purchases-in-testflight), [testing auto-renew off](https://developer.apple.com/documentation/storekit/testing-disabling-auto-renew), and [first in-app purchase submission](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase).

## Live one-to-one classes

Private proposed teacher-seller policy `class-usd-tax-v3-teacher-seller` for new bookings (existing bookings retain their accepted policy):

**Not authorization to launch.** Explicit `CLASS_PAYMENT_MERCHANT_MODEL=teacher` is required before a new live class sale or new live onboarding. The teacher’s Stripe account must have the Merchant and Recipient configurations, active card payments, active transfers and payouts, matching approved public seller name, current individual Tax verification, and the owner’s separate review. Checkout sets the immutable teacher as `on_behalf_of` on the PaymentIntent and names the seller before payment confirmation; legacy platform-merchant rows are never reclassified. The platform retains its approved delayed transfer, fee and refund flow. Stripe merchant provisioning, receipt/descriptor consistency, JP seller onboarding, operator legal/tax authority, and any required invoice issuance remain separately unverified. No new live capability, legal agreement, invoice fee, tax registration or real payment is approved by this candidate.


- Teacher sets separate USD lesson prices for 25/50-minute lessons (1.00–1,000.00 each), excluding applicable tax. Stripe-hosted Checkout adds tax and shows the final total before payment. Commission and teacher allocation exclude collected tax; eligible full refunds include tax.
- Completed paid hours, across teaching languages, determine commission: below 20h = 30%; 20–99h = 25%; 100–399h = 20%; 400h+ = 15%. Scheduled minutes count only after an actually paid, completed class ends. Free pilot/ticket, refunded and disputed classes do not count. Rate/amount snapshots never change retrospectively.
- Full refund for learner cancellation at least 12h before class and any teacher cancellation. Late learner cancellation/no-show has no automatic refund. Disputes and teacher no-shows remain reviewable. Mandatory consumer rights remain applicable.
- Stripe processing fees come from the platform share. Teacher earnings transfer after completion and explicit owner review. Bank payout timing is separate; this is not escrow.

Card/eligible Apple Pay checkout is for real-time one-to-one tutoring only. Group classes/digital products must not use this endpoint. Digital Premium continues through Apple IAP on iOS.

For new teacher-seller bookings, use Stripe Connect v2 Merchant and Recipient configurations on the same teacher account, with Express Dashboard and hosted identity/bank onboarding. The existing Japanese recipient-only sandbox verifies the historical payout and Tax path only; new merchant capability, hosted onboarding, KYC and receipt/statement descriptor remain unverified with Stripe. Do not create or upgrade live accounts until approved. Initial teacher payout country allowlist is JP. Cross-border payout support must be verified with Stripe before expanding it; never infer it from nationality or a country selector.

### Server setup

Use a dedicated restricted credential with only required permissions for Checkout, payments/refunds, charges, Connect v2 accounts/account links and transfers. Configure `CLASS_STRIPE_SECRET_KEY`, `CLASS_STRIPE_WEBHOOK_SECRET` and the HTTPS `BILLING_PUBLIC_URL`. Existing legacy Stripe Premium Checkout remains disconnected.

Use the existing **platform-account snapshot webhook** at `/api/class-payments/webhook` (preserve its destination identity and signing secret; add only missing subscriptions after approval) for:

- `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`
- `refund.created`, `refund.updated`, `refund.failed`
- `charge.refunded`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`

Webhook signatures, mode/account matching, current Stripe state and immutable amount/currency/ownership must verify. Checkout return URLs cannot confirm a booking. A paid-but-unavailable or expired reservation queues a refund. The maintenance worker retries reconciliation, expired holds, refunds and transfer reversals. Keep `READINESS_MAINTENANCE_ENABLED=true` and monitor failures. Loss/dispute review is a platform responsibility.

Set `CLASS_PAYMENTS_ENABLED=true` only in isolated Staging after applicable test fixtures and normal reviews pass. New live sales require `CLASS_PAYMENT_MERCHANT_MODEL=teacher`, `CLASS_PAYMENT_TAX_LIABILITY=account`, explicit `CLASS_PAYMENT_TAX_CODE`, all three platform sales/tax approval flags (`CLASS_PAYMENTS_ENABLED`, `CLASS_PAYMENTS_LIVE_APPROVED`, `CLASS_PAYMENT_TAX_REVIEWED`), current teacher-level tax/merchant/payout review, required published policies, and actual provider verification. The teacher’s connected account is the Tax liability account; never fall back to platform Tax. Historical platform-merchant/Tax rows retain their immutable snapshots and remain serviceable with new sales disabled. Leave production sales/tax approval flags false until the operator’s legal/tax authority, merchant onboarding and applicable registrations are confirmed.

Stripe Tax must be configured and verified on the actual teacher’s connected Stripe account for teacher-liable new sales. Product classification candidates in Stripe's current official catalog include `txcd_20060045` (Training Services - Live Virtual) and `txcd_20060059` (Tutoring); final classification must be confirmed for the offered service, rather than inferred as a generic digital product. No default product code or tax-liability choice is silently supplied. Historical sandbox fixtures included self-liability simulations; current teacher-liability sandbox fixtures use the live-virtual code and the connected teacher’s test Tax setup only. Zero tax can mean no registration exists for the customer's jurisdiction and is not proof of exemption. Do not create fictional live registrations.

Each new payment snapshots exclusive tax mode, product code and liability. Paid reconciliation requires a completed provider tax calculation, an unchanged lesson subtotal, no discounts/shipping, a consistent tax-inclusive total and matching PaymentIntent/Charge. Tax/total snapshots cannot change on replay. Existing legacy sessions remain reconcilable. Teacher transfers use verified gross settlement multiplied by the ratio of the teacher’s tax-exclusive earnings plus any teacher-liable collected tax to the collected tax-inclusive total; platform-liable tax remains outside teacher allocation even after FX. The fee and commission basis remains tax-exclusive. Refunds use the full collected total; Stripe's Checkout tax integration handles its associated tax records (verify actual provider reversal before live activation).

References: https://docs.stripe.com/tax/checkout/page, https://docs.stripe.com/tax/tax-codes, https://docs.stripe.com/tax/tax-for-marketplaces.

Paid classes are limited to 60 days ahead and at least 45 minutes notice. Confirm the platform balance/payout schedule retains enough funds for committed teacher shares, refunds and disputes; default automatic bank payouts must not drain the funds needed for later transfers. Release/review timing must meet Stripe holding limits.

Required provider tests: 3DS, decline, cancelled browser, delayed payment, repeated webhook, price change during checkout, simultaneous reservations, paid rescheduling, early/late cancellation, teacher cancellation, failed/pending refund, partial refund, dispute before/after transfer, failed transfer, invalid KYC and account deletion. Verify actual hosted onboarding and Apple Pay on an eligible device. Automated provider mocks do not substitute for these checks.

### Administration

Owner payment endpoints are `/api/class-payments/admin`, `POST /api/class-payments/admin/:paymentId/refund`, and `POST /api/class-payments/admin/:paymentId/release`. Both mutation routes require the authenticated platform owner and write an audit record. Releases recheck settlement, dispute/refund state, class completion/end time and recipient capability; transfers use stable idempotency keys. Separate charges and transfers retain commission through transfer math, not application fees. Refunding/reversing already-transferred funds may fail and requires operator resolution; never mark a bank payout successful from an API transfer.

## iPhone update after merge

```bash
cd ~/Developer/continuum-language
npm run ios:update
```

Then open the main App scheme, select the approved paid Developer team and correct App Store bundle ID, and run the connected iPhone. For TestFlight, archive a distribution-signed Release build and upload it through Xcode. This repository environment cannot sign with the owner's certificate or validate their physical phone.

## Official references

- https://developer.apple.com/app-store/review/guidelines/#business
- https://developer.apple.com/help/app-store-connect/manage-agreements/sign-and-update-agreements/
- https://developer.apple.com/documentation/storekit/product
- https://docs.stripe.com/connect/marketplace/tasks/accept-payment/separate-charges-and-transfers
- https://docs.stripe.com/connect/connect-cross-border-payouts


## Final release preparation (15 December 2026, MYT)

The next candidate includes genuine display-only word-tile shuffling for Light, Standard and their shared Premium/classroom player. Existing token indexes and grading remain unchanged so saved selections still resolve correctly. The earlier reviewed Portuguese direction explanations are included as well. A frontend update is required for the tile change; a server-only deployment cannot update an installed native bundle.

The repository defaults to the development bundle. Verify the Bundle ID in App Store Connect app 6845623714; the Account Holder previously supplied `com.continuum.language` and team `K243P9W6JJ`. Do not treat the default `.dev` project as a distribution identity. Supply the next **unused** build number: 11 is the last build number explicitly recorded in this conversation, not a live App Store Connect inventory.

From an updated, clean `main` checkout on the signing Mac, inspect the plan first (12 below is only an example if 11 remains the latest uploaded build):

```sh
npm run ios:archive -- --target=app-store --bundle-id=com.continuum.language --team=K243P9W6JJ --build=12 --dry-run
```

Remove `--dry-run` after checking the actual app record and build number. The helper builds against Production, preserves the source project's personal signing settings by archiving a disposable copy, and checks the archive's app ID, build number, bundled assets, source revision and local StoreKit flag. It opens the verified archive in Organizer and writes a non-secret JSON receipt beside it. It does **not** upload, submit for review, change billing gates or enable push/link capabilities. Choose the normal App Store Connect upload route.

Before submitting, complete the existing App Review draft with live App Store metadata: the exact candidate build, monthly/yearly products plus group in the first submission, screenshots from that candidate, privacy/age/territory answers, and a working dedicated review learner eligible for Sandbox verification on Production. Store demo credentials only in App Store Connect's review fields, never Git. Use manual release to keep publication separately controlled.

## Restore the existing Staging TestFlight test (17 December 2026, MYT)

The build-17 command selected Production while the existing tester account and verified Sandbox purchase flow used Staging. Production has no explicit Apple environment or Sandbox tester list configured; it must not be enabled as a shortcut for this rollback. Keep the existing data stores and purchase gates intact.

Use a clean `main` checkout on the signing Mac, supply the next unused build number, and select the backend explicitly:

```sh
npm run ios:archive -- --target=testflight-staging --bundle-id=com.continuum.language --team=K243P9W6JJ --build=18
```

18 is the next candidate after 17, not a live inventory lookup. The build retains the App Store bundle/team and all current UI and lesson code, but bundles `https://unique-contentment-staging.up.railway.app` as its API/media origin. Its archive and receipt live under `.media-build/testflight-staging`; the receipt has `reviewEligible:false`. Upload through Organizer for TestFlight testing only. An installed native bundle needs an update; a web deployment cannot redirect its bundled transport.

The CLI now rejects missing, unknown or misspelled targets instead of implicitly choosing Production. The archive verifies its recorded build-time API origin, copied source/assets and signing identity. For the future App Review candidate, explicitly choose `--target=app-store` and finish the Production purchase/tester setup first. After installing the Staging candidate, sign out of the Production account and sign in with the original Staging test account; then confirm purchase, restore and expiry on-device.


## Teacher-account tax pilot — 21 December 2026

Ken chose a provisional pilot using the teacher's own Stripe Tax settings, with teacher-as-supplier and Continuum as intermediary. Set CLASS_PAYMENT_TAX_LIABILITY=account only in isolated billing staging for the pilot. Existing payment rows retain their stored self/legacy setting and recipient account; configuration changes do not rewrite old payments.

New account-mode Checkout requires a server-side read of the booked teacher's Tax settings, active status and matching test/live mode. The existing credential needs Tax settings read permission; missing access returns a safe503 and never falls back to self. Do not add a tax registration merely to force a nonzero test or treat active settings/zero tax as a legal exemption. Real registrations and each teacher's reviewed obligations are still required where applicable. Live account-mode teachers additionally remain blocked unless their tax_reviewed flag is explicitly set after documented individual review; this pilot does not provide or perform that approval.

Stripe Checkout receives automatic_tax.liability={type:account,account:the stored connected recipient}. Reconciliation checks this exact identity, including expanded account responses. Commission and teacher earnings still exclude tax. When the teacher is liable, transfer allocation uses teacher earnings PLUS collected tax divided by the collected total, keeping teacher earnings and collected tax distinct; legacy self mode still excludes tax from teacher transfers. Example: USD15 lesson, USD1.50 tax, USD10.50 teacher earnings -> USD12 teacher allocation, USD4.50 platform commission. At gross JPY2475 settlement, JPY1800 is transferred. Full tax-inclusive refund and transfer reversal retain their normal safeguards.

The teacher earnings view separately reports transferred lesson tax in quote USD; actual transfer amounts/currency remain in the owner operations view. This is not automatic tax remittance and does not implement a separate tax on Continuum commission. Tax settings/onboarding, real liability and jurisdiction review, credential permissions and provider-level teacher-mode testing must be verified before activation.

Reference: https://docs.stripe.com/tax/tax-for-platforms (Checkout / separate charges and transfers).


## Prepare real teacher onboarding while sales remain closed

CLASS_PAYMENT_ONBOARDING_ENABLED=true permits approved teachers to create/resume their own Stripe payout onboarding, refresh recipient status and access their own payout dashboard before class sales open. The teacher payment view shows these actions separately from price editing and paid-booking acceptance. Authentication, teacher role, approved-profile requirements for onboarding and test-mode environment isolation remain enforced. Checkout, price activation, release and all global/per-teacher tax review gates are unchanged. This flag does not create an account for anyone automatically or approve tax obligations. Teachers must supply their actual details directly in Stripe.

The actual production Stripe connected-account page was empty on21December2026, showing “onboard your first users.” There were no already-configured live recipient accounts to activate; sandbox fixtures must not be treated as live teachers. Ken selected all configured teachers as the launch audience. Live sales remain closed until actual eligible accounts exist. Preply's current15December2026 payment policy and tutor tax help describe tutors as suppliers with the platform as disclosed agent and require applicable tutor tax information; copying this role allocation does not fill in a teacher's missing Stripe setup. Sources: https://termsofuse.preply.com/terms_of_use/en_RefundPolicy.pdf and https://help.preply.com/en/articles/6246414-how-to-pay-taxes-if-you-re-a-tutor-on-preply .
