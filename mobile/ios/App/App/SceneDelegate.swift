import UIKit
import Capacitor

// Az ablak UIKit-tel készül, nem SwiftUI-jal (a Capacitor sablonja SwiftUI-s, App.swift). SwiftUI-ban a webnézet az
// .ignoresSafeArea() miatt nulla biztonságos teret kapott, így az oldal env(safe-area-inset-*) értékei is nullák
// voltak, és a fejléc becsúszott a notch és az óra alá. Itt a webnézet a teljes képernyőt kitölti (contentInset:
// "never"), de a notch, az óra és a home-csík helyét ismeri, és az oldal azzal hagy helyet (viewport-fit=cover).
//
// A gyökér az AppViewController (lehúzásos frissítés, AppViewController.swift).
//
// A megnyitott linkek (egyedi séma, Universal Links) a Capacitor saját továbbítójához mennek. A matrozkereso.com
// linkjeit (App.entitlements, applinks) ezen felül a webnézet be is tölti (AppViewController.openAppLink).
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        let root = AppViewController()
        window.rootViewController = root
        self.window = window
        window.makeKeyAndVisible()
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        // Az app egy link megnyitására indult el.
        for activity in connectionOptions.userActivities {
            if let url = Self.webLink(activity) { root.openAppLink(url) }
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
        if let url = Self.webLink(userActivity) { (window?.rootViewController as? AppViewController)?.openAppLink(url) }
    }

    private static func webLink(_ activity: NSUserActivity) -> URL? {
        guard activity.activityType == NSUserActivityTypeBrowsingWeb else { return nil }
        return activity.webpageURL
    }
}
