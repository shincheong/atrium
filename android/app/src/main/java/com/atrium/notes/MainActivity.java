package com.atrium.notes;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AtriumGooglePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
