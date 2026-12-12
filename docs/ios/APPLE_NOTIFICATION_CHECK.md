# Verify Apple Sandbox notifications

The Sandbox URL for the current isolated Staging backend is:

`https://unique-contentment-staging.up.railway.app/api/billing/apple/notifications`

The owner's current App Store Connect dialog shows only the URL field. Do not assume an unseen version selector exists or infer event-version configuration from a saved URL. The receiver accepts Apple's signed V2 payloads. Keep the production URL separate.

## Request one real TEST notification

Use the checked-in diagnostic on a trusted Mac with Node dependencies installed and Railway CLI authentication already available. It obtains credentials from the explicitly selected Staging service in memory; do not print the environment or paste private keys into commands or chat.

From the repository root:

```bash
railway run --no-local \
  --project a9fc8ce8-6a6d-4052-b77a-a8e9d0be5223 \
  --environment 244098f9-90c9-46f1-bb91-b1398922319d \
  --service 63037ad9-5472-4253-a507-8b14ebec9d41 \
  node scripts/check-apple-notifications.mjs --request
```

The script refuses any environment other than `APPLE_STORE_ENVIRONMENT=Sandbox`, sends one test request, then polls its status. It does not query the database, change a subscription, activate purchases, or modify Apple/Railway configuration. It never prints the private key, authorization JWT or signed notification payload. The returned test token identifies this diagnostic only; it is not an API credential.

- `delivered`: Apple reports at least one `SUCCESS` delivery attempt. Correlate a POST to `/api/billing/apple/notifications` and HTTP 200 in the Staging logs.
- `pending` (exit 2): the bounded polling period ended before a delivery attempt was available. Recheck the printed token with `--token=<test token>` rather than requesting repeated tests.
- `delivery_failed` (exit 2): inspect Apple's send-attempt result and the receiver's status. Fix the actual cause; do not disable signature verification.
- `apple_api_error` (exit 1): the script prints only HTTP/API codes. A 404 at the initial request can mean no notification URL is configured; a 401 requires checking the key/issuer/bundle combination securely.

Apple always sends TEST in V2 format even if the event URL was configured for V1. Therefore a delivered TEST proves signed TEST delivery, **not** the configured version for real events or correct renewal/expiry/refund behavior. Verify a subsequent real signed subscription event separately. Do not change the cancelled subscription used for the 13 December expiry check merely to generate a notification.

The connected Railway OAuth tools expose credential names but not their values and do not offer an arbitrary shell in this service. That is why the real Apple API request needs this trusted CLI execution rather than pretending that a configuration read proves delivery.

## Membership refresh regression

`main.jsx` used to key the entire page subtree by every membership-change event. On the Account page, successful StoreKit recovery emitted that event, remounted the purchase panel, and recovered the same current entitlement again until verification was rate limited. Account now keeps its page identity stable; Membership's existing event listener reloads the actual server state. Other pages still refresh when entitlement changes.

`scripts/qa-apple-membership-refresh.mjs` renders the real Membership/purchase components under the actual fragment-key expression extracted from App, with synthetic server responses and StoreKit. It checks one initial recovery, no recovery restart on membership updates, explicit Refresh/Restore and expiry transition. No real account or Apple purchase is used.

## References

- https://developer.apple.com/documentation/appstoreserverapi/request-a-test-notification
- https://developer.apple.com/documentation/appstoreserverapi/get-test-notification-status
- https://developer.apple.com/documentation/storekit/enabling-app-store-server-notifications
- https://docs.railway.com/cli/run
