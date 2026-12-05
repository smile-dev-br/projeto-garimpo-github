package com.garimpo.opensource;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ModelAssetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
