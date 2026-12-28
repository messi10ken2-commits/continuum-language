package com.continuum.language;

import android.os.Handler;
import android.os.Looper;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Read-only QA recovery. No purchase launch, consumption, or local acknowledgement.
// The authenticated sandbox backend checks testPurchase and actual account ownership.
@CapacitorPlugin(name="ContinuumPlayBilling")
public final class ContinuumPlayBilling extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private BillingClient client;
    private PluginCall active;
    private Runnable timeout;

    @PluginMethod
    public void queryTestSubscriptions(PluginCall call) {
        final String accountId = call.getString("accountId");
        if (accountId == null || !accountId.matches("[a-f0-9]{64}")) {
            call.reject("Store account is unavailable");
            return;
        }
        main.post(() -> start(call, accountId));
    }

    private void start(PluginCall call, String accountId) {
        if (active != null) { call.reject("Store operation already in progress"); return; }
        active = call;
        try {
            client = BillingClient.newBuilder(getContext())
                .setListener((result, purchases) -> {})
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build();
            timeout = () -> finish(call, null, "Google Play did not respond");
            main.postDelayed(timeout, 15000);
            client.startConnection(new BillingClientStateListener() {
                @Override public void onBillingSetupFinished(BillingResult result) {
                    main.post(() -> {
                        if (active != call) return;
                        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                            finish(call, null, "Google Play is unavailable");
                            return;
                        }
                        try {
                            client.queryPurchasesAsync(QueryPurchasesParams.newBuilder()
                                .setProductType(BillingClient.ProductType.SUBS).build(), (response, purchases) ->
                                main.post(() -> {
                                    if (active != call) return;
                                    if (response.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                                        finish(call, null, "Unable to read subscriptions");
                                        return;
                                    }
                                    JSArray rows = new JSArray();
                                    for (Purchase purchase : purchases) {
                                        if (purchase.getAccountIdentifiers() == null ||
                                            !accountId.equals(purchase.getAccountIdentifiers().getObfuscatedAccountId())) continue;
                                        int state = purchase.getPurchaseState();
                                        if (state != Purchase.PurchaseState.PURCHASED &&
                                            state != Purchase.PurchaseState.PENDING) continue;
                                        JSObject row = new JSObject();
                                        row.put("accountId", accountId);
                                        row.put("state", state == Purchase.PurchaseState.PURCHASED ? "purchased" : "pending");
                                        if (state == Purchase.PurchaseState.PURCHASED) row.put("token", purchase.getPurchaseToken());
                                        rows.put(row);
                                    }
                                    JSObject payload = new JSObject();
                                    payload.put("purchases", rows);
                                    finish(call, payload, null);
                                }));
                        } catch (Exception error) { finish(call, null, "Unable to read subscriptions"); }
                    });
                }
                @Override public void onBillingServiceDisconnected() {
                    main.post(() -> finish(call, null, "Google Play disconnected"));
                }
            });
        } catch (Exception error) { finish(call, null, "Google Play is unavailable"); }
    }

    private void finish(PluginCall call, JSObject result, String error) {
        if (active != call) return;
        active = null;
        if (timeout != null) main.removeCallbacks(timeout);
        timeout = null;
        BillingClient connected = client;
        client = null;
        if (connected != null) connected.endConnection();
        if (error == null) call.resolve(result); else call.reject(error);
    }

    @Override protected void handleOnDestroy() {
        if (active != null) finish(active, null, "Store screen closed");
        super.handleOnDestroy();
    }
}
