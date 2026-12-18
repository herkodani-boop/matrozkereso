import UIKit
import Capacitor

// Az ablak UIKit-tel készül, nem SwiftUI-jal (a Capacitor sablonja SwiftUI-s, App.swift). SwiftUI-ban a webnézet az
// .ignoresSafeArea() miatt nulla biztonságos teret kapott, így az oldal env(safe-area-inset-*) értékei is nullák
// voltak, és a fejléc becsúszott a notch és az óra alá. Itt a webnézet a teljes képernyőt kitölti (contentInset:
// "never"), de a notch, az óra és a home-csík helyét ismeri, és az oldal azzal hagy helyet (viewport-fit=cover).
//
// A gyökér az AppViewController (lehúzásos frissítés, AppViewController.swift).
//
// A megnyitott linkek (egyedi séma, Universal Links) a Capacitor saját továbbítójához mennek.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = AppViewController()
        self.window = window
        window.makeKeyAndVisible()
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
