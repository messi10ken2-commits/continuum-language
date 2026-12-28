package com.continuum.language;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle state) {
        registerPlugin(ContinuumNative.class);
        registerPlugin(ContinuumPlayBilling.class);
        super.onCreate(state);
    }
}
