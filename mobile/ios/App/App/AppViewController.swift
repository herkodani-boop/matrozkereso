import UIKit
import WebKit
import Capacitor

// A Capacitor nézetvezérlője lehúzásos frissítéssel. A webnézet görgetőnézetére UIRefreshControl kerül; lehúzáskor az
// oldal az "app:refresh" eseményt kapja (components/native-app-bridge.tsx), és a PullRefresh.done híváson át szól
// vissza, hogy a pörgettyű leállhat. Ha nem szól (vagy nem a Matrózkereső oldala van nyitva, például a hálózat nélküli
// lap, amely magától újrapróbálja), a pörgettyű pár másodperc után maga áll le.
class AppViewController: CAPBridgeViewController {
    private let refreshControl = UIRefreshControl()
    private var stopTimer: Timer?

    // Ennyi után áll le a pörgettyű, ha az oldal nem szólt vissza.
    private static let timeout: TimeInterval = 8

    override func capacitorDidLoad() {
        let plugin = PullRefreshPlugin()
        plugin.owner = self
        bridge?.registerPluginInstance(plugin)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        guard let scrollView = webView?.scrollView else { return }
        // A Capacitor kikapcsolja a lecsúszást; a lehúzáshoz kell. Vízszintesen nem mozog.
        scrollView.bounces = true
        scrollView.alwaysBounceVertical = true
        scrollView.alwaysBounceHorizontal = false
        // A logó kékje világos módban, sötét módban világosabb árnyalat (a sötét háttéren is látsszon).
        refreshControl.tintColor = UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(red: 0.55, green: 0.78, blue: 0.90, alpha: 1)
                : UIColor(red: 0.055, green: 0.247, blue: 0.341, alpha: 1)
        }
        refreshControl.addTarget(self, action: #selector(pulled), for: .valueChanged)
        scrollView.refreshControl = refreshControl
    }

    @objc private func pulled() {
        stopTimer?.invalidate()
        stopTimer = Timer.scheduledTimer(withTimeInterval: Self.timeout, repeats: false) { [weak self] _ in
            self?.finishRefresh()
        }
        guard let host = webView?.url?.host, host == "matrozkereso.com" || host.hasSuffix(".matrozkereso.com") else {
            finishRefresh()
            return
        }
        webView?.evaluateJavaScript("window.dispatchEvent(new Event('app:refresh'))") { [weak self] _, error in
            if error != nil { self?.finishRefresh() }
        }
    }

    func finishRefresh() {
        stopTimer?.invalidate()
        stopTimer = nil
        if refreshControl.isRefreshing { refreshControl.endRefreshing() }
    }
}

// Az oldal ezen át jelzi, hogy a frissítés véget ért (lib/native-app.ts, reportRefreshDone). CAPInstancePlugin: a híd
// nem hozza létre magától, a példányt mi adjuk át neki (capacitorDidLoad).
@objc(PullRefreshPlugin)
public class PullRefreshPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    public let identifier = "PullRefreshPlugin"
    public let jsName = "PullRefresh"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "done", returnType: CAPPluginReturnPromise),
    ]

    weak var owner: AppViewController?

    @objc func done(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.owner?.finishRefresh()
            call.resolve()
        }
    }
}
