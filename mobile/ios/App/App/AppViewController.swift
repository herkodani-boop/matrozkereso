import UIKit
import WebKit
import Capacitor

// A Capacitor nézetvezérlője lehúzásos frissítéssel. A webnézet görgetőnézetére UIRefreshControl kerül; lehúzáskor az
// oldal az "app:refresh" eseményt kapja (components/native-app-bridge.tsx), és a PullRefresh.done híváson át szól
// vissza, hogy a pörgettyű leállhat. Ha nem szól (vagy nem a Matrózkereső oldala van nyitva, például a hálózat nélküli
// lap, amely magától újrapróbálja), a pörgettyű pár másodperc után maga áll le.
//
// A webnézet a teljes képernyőt kitölti (a notch és az óra alá is), ezért a UIRefreshControl saját pörgettyűje a
// képernyő tetején, a notch mögött rajzolódna. A húzást és a "tartsd nyitva" működést a UIRefreshControl adja, a
// pörgettyűjét elrejtjük, és helyette a felső sáv (notch, óra) alatt rajzolunk egyet, a húzás mértékét követve.
class AppViewController: CAPBridgeViewController {
    private let refreshControl = UIRefreshControl()
    private var stopTimer: Timer?
    private let badge = UIView()
    private let spinner = UIActivityIndicatorView(style: .medium)
    private var offsetObservation: NSKeyValueObservation?

    // Ekkora húzásnál (pont) a pörgettyű teljesen látszik; a UIRefreshControl is nagyjából itt indít.
    private static let pullDistance: CGFloat = 60
    private static let badgeSize: CGFloat = 40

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
        // A rendszer pörgettyűje a notch mögé kerülne: elrejtjük, a sajátunkat rajzoljuk (setUpBadge).
        refreshControl.tintColor = .clear
        refreshControl.addTarget(self, action: #selector(pulled), for: .valueChanged)
        scrollView.refreshControl = refreshControl
        setUpBadge()
        offsetObservation = scrollView.observe(\.contentOffset, options: [.new]) { [weak self] _, _ in
            self?.updateBadge()
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        updateBadge()
    }

    // A pörgettyű: kerek, árnyékos korong, a logó kékjével (sötét módban világosabb kékkel, sötétszürke korongon).
    private func setUpBadge() {
        badge.isUserInteractionEnabled = false
        badge.alpha = 0
        badge.backgroundColor = UIColor { traits in
            traits.userInterfaceStyle == .dark ? UIColor(white: 0.15, alpha: 1) : .white
        }
        badge.layer.cornerRadius = Self.badgeSize / 2
        badge.layer.shadowColor = UIColor.black.cgColor
        badge.layer.shadowOpacity = 0.25
        badge.layer.shadowRadius = 4
        badge.layer.shadowOffset = CGSize(width: 0, height: 2)
        spinner.color = UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(red: 0.55, green: 0.78, blue: 0.90, alpha: 1)
                : UIColor(red: 0.055, green: 0.247, blue: 0.341, alpha: 1)
        }
        spinner.frame = CGRect(x: 0, y: 0, width: Self.badgeSize, height: Self.badgeSize)
        badge.addSubview(spinner)
        view.addSubview(badge)
    }

    // A korong a felső sáv alatt van, vízszintesen középen; húzás közben a húzás mértékével látszik és nő,
    // frissítés közben teljesen látszik, utána elhalványul.
    private func updateBadge() {
        guard let scrollView = webView?.scrollView else { return }
        let size = Self.badgeSize
        badge.bounds = CGRect(x: 0, y: 0, width: size, height: size)
        badge.center = CGPoint(x: view.bounds.midX, y: view.safeAreaInsets.top + 12 + size / 2)
        view.bringSubviewToFront(badge)

        let pull = max(0, -(scrollView.contentOffset.y + scrollView.adjustedContentInset.top))
        let progress = refreshControl.isRefreshing ? 1 : min(1, pull / Self.pullDistance)
        if progress > 0 {
            if !spinner.isAnimating { spinner.startAnimating() }
        } else if spinner.isAnimating {
            spinner.stopAnimating()
        }
        badge.alpha = progress
        let scale = 0.6 + 0.4 * progress
        badge.transform = CGAffineTransform(scaleX: scale, y: scale)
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
        UIView.animate(withDuration: 0.25) { self.updateBadge() }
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
