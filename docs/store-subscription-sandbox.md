# Store subscription testing

See [Payment launch](app-store-payment-launch.md) for the current Apple StoreKit client, signed server verification, V2 notifications, TestFlight/App Review account isolation, setup targets and deployment gates.

The legacy `/api/billing/store-sandbox` endpoint remains limited to local development or isolated Staging for historical Apple/Google fixtures. It does not enable production purchases. Local Xcode `.storekit` fixtures never grant server Premium.

Google Play production purchase UI and real-time notifications are not part of the iPhone launch. Do not present them as implemented.
