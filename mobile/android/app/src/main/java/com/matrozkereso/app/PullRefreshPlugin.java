package com.matrozkereso.app;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Az oldal ezen át jelzi, hogy a lehúzásos frissítés véget ért (lib/native-app.ts, reportRefreshDone).
@CapacitorPlugin(name = "PullRefresh")
public class PullRefreshPlugin extends Plugin {

    @PluginMethod
    public void done(PluginCall call) {
        if (getActivity() instanceof MainActivity) {
            ((MainActivity) getActivity()).finishRefresh();
        }
        call.resolve();
    }
}
