package com.matrozkereso.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

// Az alkalmazás egyetlen képernyője: a Capacitor webnézete a matrozkereso.com oldallal (capacitor.config.ts).
// A vissza gombot, a külső linkeket és a hálózat nélküli lapot a Capacitor és a weboldal kezeli
// (components/native-app-bridge.tsx).
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Betöltés közben az oldal háttere látszik (sötét módban sötét), ne fehér villanás.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.app_background));
        }
    }
}
