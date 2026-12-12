import UIKit
import WebKit

@main
final class Skies: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Game", sessionRole: session.role)
        config.delegateClass = GameScene.self
        return config
    }
}

final class GameScene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = GameView()
        self.window = window
        window.makeKeyAndVisible()
    }
}

final class GameView: UIViewController, WKNavigationDelegate {
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func loadView() {
        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.ignoresViewportScaleLimits = false
        config.userContentController.addUserScript(WKUserScript(
            source: "window.skiesTouch = true",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let game = WKWebView(frame: .zero, configuration: config)
        game.navigationDelegate = self
        game.isOpaque = false
        game.backgroundColor = UIColor(red: 0.07, green: 0.14, blue: 0.24, alpha: 1)
        game.scrollView.isScrollEnabled = false
        game.scrollView.pinchGestureRecognizer?.isEnabled = false
        game.scrollView.contentInsetAdjustmentBehavior = .never
        game.allowsLinkPreview = false
        view = game
        let gameURL = Bundle.main.url(forResource: "Kingdoms", withExtension: "html")!
        game.loadFileURL(gameURL, allowingReadAccessTo: gameURL)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }
}
