import AuthenticationServices
import CryptoKit
import UIKit
import Capacitor

// Natív belépés (lib/native-auth.ts): a telefon saját ablaka kéri el a Google- vagy Apple-azonosítót (ID token), és az
// oldal ezzel léptet be a Supabase-ben (signInWithIdToken). A Google a webnézetben tiltja a belépést.
//
// - google({ clientId, nonce }): a Google iOS-es kliensével, a rendszer belépő ablakában (ASWebAuthenticationSession,
//   ugyanaz, amit a Google saját iOS-es csomagja is használ), PKCE-vel; a kódot az app maga váltja be azonosítóra.
//   A visszatérési cím a kliensazonosító fordítottja (com.googleusercontent.apps.…:/oauth2redirect).
// - apple({ nonce }): Sign in with Apple. A nevet az Apple csak az első belépéskor adja át (givenName, familyName).
//   Az authorizationCode és a clientId (csomagazonosító) a fióktörléskori visszavonáshoz kell (lib/apple-signin.ts).
//
// A nonce a véletlen érték SHA-256 kivonata, változatlanul kerül az azonosítóba.
// Hibakódok az oldal felé: CANCELLED (bezárta az ablakot), FAILED, INVALID.
//
// CAPInstancePlugin: a példányt az AppViewController adja át a hídnak (capacitorDidLoad).
@objc(NativeAuthPlugin)
public class NativeAuthPlugin: CAPInstancePlugin, CAPBridgedPlugin, ASWebAuthenticationPresentationContextProviding,
    ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    public let identifier = "NativeAuthPlugin"
    public let jsName = "NativeAuth"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "google", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "apple", returnType: CAPPluginReturnPromise),
    ]

    weak var owner: UIViewController?
    // Amíg az ablak nyitva van, meg kell tartani (különben azonnal bezárul).
    private var webSession: ASWebAuthenticationSession?
    private var appleController: ASAuthorizationController?
    private var appleCall: CAPPluginCall?

    private static let googleSuffix = ".apps.googleusercontent.com"

    // MARK: Google

    @objc func google(_ call: CAPPluginCall) {
        guard let clientId = call.getString("clientId"), clientId.hasSuffix(Self.googleSuffix),
              let nonce = call.getString("nonce"), !nonce.isEmpty else {
            call.reject("Hiányzik a kliensazonosító vagy a nonce.", "INVALID")
            return
        }
        let scheme = "com.googleusercontent.apps." + String(clientId.dropLast(Self.googleSuffix.count))
        let redirectURI = scheme + ":/oauth2redirect"
        let verifier = Self.randomURLSafe(byteCount: 32)
        let challenge = Self.base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
        let state = Self.randomURLSafe(byteCount: 16)

        var components = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        components.queryItems = [
            URLQueryItem(name: "client_id", value: clientId),
            URLQueryItem(name: "redirect_uri", value: redirectURI),
            URLQueryItem(name: "response_type", value: "code"),
            URLQueryItem(name: "scope", value: "openid email profile"),
            URLQueryItem(name: "code_challenge", value: challenge),
            URLQueryItem(name: "code_challenge_method", value: "S256"),
            URLQueryItem(name: "nonce", value: nonce),
            URLQueryItem(name: "state", value: state),
            // Egy telefonon gyakran több Google-fiók is van: mindig kérdezzük meg, melyikkel.
            URLQueryItem(name: "prompt", value: "select_account"),
        ]
        guard let authURL = components.url else {
            call.reject("Hibás belépési cím.", "INVALID")
            return
        }

        DispatchQueue.main.async {
            let session = ASWebAuthenticationSession(url: authURL, callbackURLScheme: scheme) { [weak self] callbackURL, error in
                self?.webSession = nil
                if let error = error as? ASWebAuthenticationSessionError, error.code == .canceledLogin {
                    call.reject("A belépés megszakadt.", "CANCELLED")
                    return
                }
                if let error = error {
                    call.reject(error.localizedDescription, "FAILED")
                    return
                }
                let items = callbackURL.flatMap { URLComponents(url: $0, resolvingAgainstBaseURL: false)?.queryItems } ?? []
                func item(_ name: String) -> String? { items.first(where: { $0.name == name })?.value }
                if let googleError = item("error") {
                    call.reject("Google: \(googleError)", googleError == "access_denied" ? "CANCELLED" : "FAILED")
                    return
                }
                guard item("state") == state, let code = item("code") else {
                    call.reject("Hibás válasz a Google-től.", "FAILED")
                    return
                }
                Self.exchange(code: code, clientId: clientId, redirectURI: redirectURI, verifier: verifier, call: call)
            }
            session.presentationContextProvider = self
            // A Safari meglévő Google-belépése használható (nem kell újra beírni a jelszót).
            session.prefersEphemeralWebBrowserSession = false
            self.webSession = session
            if !session.start() {
                self.webSession = nil
                call.reject("A belépő ablak nem nyílt meg.", "FAILED")
            }
        }
    }

    // A kód beváltása azonosítóra. Az iOS-es kliensnek nincs titkos kulcsa, a PKCE védi.
    private static func exchange(code: String, clientId: String, redirectURI: String, verifier: String, call: CAPPluginCall) {
        var request = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
        request.httpMethod = "POST"
        request.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        let fields = [
            "code": code,
            "client_id": clientId,
            "redirect_uri": redirectURI,
            "code_verifier": verifier,
            "grant_type": "authorization_code",
        ]
        request.httpBody = fields.map { "\($0.key)=\(formEncode($0.value))" }.joined(separator: "&").data(using: .utf8)

        URLSession.shared.dataTask(with: request) { data, _, error in
            if let error = error {
                call.reject(error.localizedDescription, "FAILED")
                return
            }
            guard let data = data,
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let idToken = json["id_token"] as? String else {
                let body = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
                call.reject("A Google nem adott azonosítót. \(body.prefix(200))", "FAILED")
                return
            }
            call.resolve(["idToken": idToken])
        }.resume()
    }

    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        return anchor()
    }

    // MARK: Apple

    @objc func apple(_ call: CAPPluginCall) {
        guard let nonce = call.getString("nonce"), !nonce.isEmpty else {
            call.reject("Hiányzik a nonce.", "INVALID")
            return
        }
        DispatchQueue.main.async {
            if let previous = self.appleCall {
                previous.reject("Új belépés indult.", "CANCELLED")
            }
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.fullName, .email]
            request.nonce = nonce
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            self.appleCall = call
            self.appleController = controller
            controller.performRequests()
        }
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let call = appleCall else { return }
        appleCall = nil
        appleController = nil
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = credential.identityToken,
              let idToken = String(data: tokenData, encoding: .utf8) else {
            call.reject("Az Apple nem adott azonosítót.", "FAILED")
            return
        }
        var result: [String: Any] = ["idToken": idToken]
        // A szerver ezt váltja be refresh tokenre (kb. 5 percig él), hogy fióktörléskor az Apple-nél is visszavonhassa.
        // A clientId a csomagazonosító (éles vagy teszt app): a beváltás és a visszavonás ennek a nevében megy.
        if let codeData = credential.authorizationCode, let code = String(data: codeData, encoding: .utf8) {
            result["authorizationCode"] = code
        }
        if let bundleId = Bundle.main.bundleIdentifier { result["clientId"] = bundleId }
        if let givenName = credential.fullName?.givenName { result["givenName"] = givenName }
        if let familyName = credential.fullName?.familyName { result["familyName"] = familyName }
        call.resolve(result)
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        guard let call = appleCall else { return }
        appleCall = nil
        appleController = nil
        if let error = error as? ASAuthorizationError, error.code == .canceled {
            call.reject("A belépés megszakadt.", "CANCELLED")
        } else {
            call.reject(error.localizedDescription, "FAILED")
        }
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        return anchor()
    }

    // MARK: Segédek

    private func anchor() -> ASPresentationAnchor {
        if let window = owner?.view.window { return window }
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        if let window = scenes.flatMap({ $0.windows }).first(where: { $0.isKeyWindow }) { return window }
        return ASPresentationAnchor()
    }

    private static func randomURLSafe(byteCount: Int) -> String {
        var bytes = [UInt8](repeating: 0, count: byteCount)
        _ = SecRandomCopyBytes(kSecRandomDefault, byteCount, &bytes)
        return base64URL(Data(bytes))
    }

    private static func base64URL(_ data: Data) -> String {
        return data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }

    private static func formEncode(_ value: String) -> String {
        var allowed = CharacterSet.alphanumerics
        allowed.insert(charactersIn: "-._~")
        return value.addingPercentEncoding(withAllowedCharacters: allowed) ?? value
    }
}
