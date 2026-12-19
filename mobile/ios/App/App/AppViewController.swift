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

    // Egy megnyitott link (Universal Links, SceneDelegate), amely a webnézet elkészülte előtt érkezett.
    private var pendingLink: URL?

    override func capacitorDidLoad() {
        let plugin = PullRefreshPlugin()
        plugin.owner = self
        bridge?.registerPluginInstance(plugin)
        let auth = NativeAuthPlugin()
        auth.owner = self
        bridge?.registerPluginInstance(auth)
    }

    // A matrozkereso.com megnyitott linkje (megerősítő levél, meghívó, hirdetés): a webnézet ezt tölti be. A Capacitor
    // magától nem teszi meg, csak jelzi az oldalnak. Csak az app saját oldala (a teszt appnál a test., az élesnél a www.).
    func openAppLink(_ url: URL) {
        guard url.scheme == "https", let host = url.host, host == bridge?.config.serverURL.host else { return }
        guard let webView = webView else {
            pendingLink = url
            return
        }
        webView.load(URLRequest(url: url))
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        if let link = pendingLink {
            pendingLink = nil
            openAppLink(link)
        }
        guard let scrollView = webView?.scrollView else { return }
        // A Capacitor kikapcsolja a lecsúszást; a lehúzáshoz kell. Vízszintesen nem mozog.
        scrollView.bounces = true
        scrollView.alwaysBounceVertical = true
        scrollView.alwaysBounceHorizontal = false
        // A pörgettyűt az oldal rajzolja (components/native-app-bridge.tsx, RefreshSpinner): a webnézet a notch alá is
        // kinyúlik, a rendszer pörgettyűje oda kerülne, vagy nem is látszana. A húzás és a nyitva tartás a miénk.
        refreshControl.tintColor = .clear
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
