package com.matrozkereso.app;

import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;
import com.getcapacitor.BridgeActivity;

// Az alkalmazás egyetlen képernyője: a Capacitor webnézete a matrozkereso.com oldallal (capacitor.config.ts).
// A vissza gombot, a külső linkeket és a hálózat nélküli lapot a Capacitor és a weboldal kezeli
// (components/native-app-bridge.tsx).
//
// Lehúzásos frissítés: a webnézet SwipeRefreshLayoutban van (csak akkor indul, ha a lap a tetején áll). Lehúzáskor az
// oldal az "app:refresh" eseményt kapja, és a PullRefresh.done híváson át szól vissza, hogy a pörgettyű leállhat;
// ha nem szól (vagy nem a Matrózkereső oldala van nyitva, például a hálózat nélküli lap, amely magától újrapróbálja),
// a pörgettyű pár másodperc után maga áll le.
public class MainActivity extends BridgeActivity {

    // Ennyi után áll le a pörgettyű, ha az oldal nem szólt vissza.
    private static final long REFRESH_TIMEOUT_MS = 8000;
    // A pörgettyű nyugalmi helye a felső sáv alatt, dp-ben.
    private static final int SPINNER_REST_DP = 64;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable stopRefreshing = this::finishRefresh;
    private SwipeRefreshLayout swipeRefresh;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(PullRefreshPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Betöltés közben az oldal háttere látszik (sötét módban sötét), ne fehér villanás.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.app_background));
            setUpPullToRefresh(getBridge().getWebView());
        }
    }

    private void setUpPullToRefresh(WebView webView) {
        ViewGroup parent = (ViewGroup) webView.getParent();
        if (parent == null) return;
        int index = parent.indexOfChild(webView);
        ViewGroup.LayoutParams params = webView.getLayoutParams();
        parent.removeView(webView);

        swipeRefresh = new SwipeRefreshLayout(this);
        swipeRefresh.addView(webView, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        parent.addView(swipeRefresh, index, params);
        applyRefreshColors();

        // A pörgettyű a felső sáv (óra, notch) alatt jelenjen meg, ne a webnézet alá csússzon.
        float density = getResources().getDisplayMetrics().density;
        ViewCompat.setOnApplyWindowInsetsListener(swipeRefresh, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            swipeRefresh.setProgressViewOffset(true, bars.top, bars.top + Math.round(SPINNER_REST_DP * density));
            return insets;
        });

        swipeRefresh.setOnRefreshListener(() -> {
            handler.removeCallbacks(stopRefreshing);
            handler.postDelayed(stopRefreshing, REFRESH_TIMEOUT_MS);
            if (!isOwnPage(webView.getUrl())) {
                finishRefresh();
                return;
            }
            webView.evaluateJavascript("window.dispatchEvent(new Event('app:refresh'))", null);
        });
    }

    private static boolean isOwnPage(String url) {
        if (url == null) return false;
        String host = Uri.parse(url).getHost();
        return host != null && (host.equals("matrozkereso.com") || host.endsWith(".matrozkereso.com"));
    }

    private void applyRefreshColors() {
        if (swipeRefresh == null) return;
        swipeRefresh.setColorSchemeColors(ContextCompat.getColor(this, R.color.refresh_spinner));
        swipeRefresh.setProgressBackgroundColorSchemeColor(ContextCompat.getColor(this, R.color.refresh_background));
    }

    // Az oldal (PullRefreshPlugin) vagy az időkorlát hívja; bármelyik szálról.
    public void finishRefresh() {
        runOnUiThread(() -> {
            handler.removeCallbacks(stopRefreshing);
            if (swipeRefresh != null && swipeRefresh.isRefreshing()) swipeRefresh.setRefreshing(false);
        });
    }

    // A sötét/világos mód váltása nem indítja újra az ablakot (AndroidManifest configChanges): a színeket újra kell adni.
    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        applyRefreshColors();
    }
}
