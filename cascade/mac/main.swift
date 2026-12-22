import AppKit
import WebKit
import GameController

// The game is a self-contained offline document. It owns input navigation,
// sound and saves. This host supplies a Mac window and the same pad events as TV.
final class Game: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var window: NSWindow!
    var game: WKWebView!
    let checking = CommandLine.arguments.contains("--verify")
    var timer: Timer?
    var ready = false
    var previous: [ObjectIdentifier: Set<String>] = [:]
    var sendingAxes = false
    var lastAxes: [Int] = []
    var lastUpdate = Date.distantPast

    func applicationDidFinishLaunching(_ note: Notification) {
        let main = NSMenu()
        let item = main.addItem(withTitle: "Shattered Skies", action: nil, keyEquivalent: "")
        let menu = NSMenu()
        item.submenu = menu
        menu.addItem(withTitle: "About Shattered Skies", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        menu.addItem(.separator())
        menu.addItem(withTitle: "Hide Shattered Skies", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        menu.addItem(withTitle: "Quit Shattered Skies", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let view = NSMenu(title: "Window")
        main.addItem(withTitle: "Window", action: nil, keyEquivalent: "").submenu = view
        view.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        let full = view.addItem(withTitle: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        full.keyEquivalentModifierMask = [.control, .command]
        view.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        NSApp.mainMenu = main

        let frame = NSScreen.main!.visibleFrame
        let width = min(frame.width * 0.94, (frame.height - 58) * 16 / 9)
        let bounds = NSRect(x: 0, y: 0, width: width, height: width * 9 / 16)
        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.addUserScript(WKUserScript(
            source: "window.skiesNative = true", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // Where feedback goes, and whether this copy came from the App Store or was built by hand.
        let store = FileManager.default.fileExists(atPath: Bundle.main.appStoreReceiptURL?.path ?? "")
        config.userContentController.addUserScript(WKUserScript(
            source: "globalThis.revisionOrigin = 'https://shattered-skies.revision.site'; globalThis.revisionChannel = '\(store ? "store" : "test")'",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if checking {
            config.websiteDataStore = .nonPersistent()
            config.userContentController.addUserScript(WKUserScript(
                source: "localStorage.setItem('sky-effects','off')",
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        game = WKWebView(frame: bounds, configuration: config)
        game.navigationDelegate = self
        game.underPageBackgroundColor = NSColor(red: 0.07, green: 0.14, blue: 0.23, alpha: 1)
        window = NSWindow(contentRect: bounds, styleMask: [.titled, .resizable, .closable, .miniaturizable],
                          backing: .buffered, defer: false)
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
        window.title = "Shattered Skies — The Cascades  ·  v\(version)"
        window.contentMinSize = NSSize(width: 800, height: 450)
        window.contentView = game
        window.isReleasedWhenClosed = false
        window.collectionBehavior = [.fullScreenPrimary]
        window.center()
        if !checking {
            window.setFrameAutosaveName("SkiesMain")
            window.makeKeyAndOrderFront(nil)
            window.makeFirstResponder(game)
            NSApp.activate(ignoringOtherApps: true)
        }
        let file = Bundle.main.url(forResource: "Kingdoms", withExtension: "html")!
        game.loadFileURL(file, allowingReadAccessTo: file)
        if checking {
            DispatchQueue.main.asyncAfter(deadline: .now() + 24) { exit(2) }
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.evaluateJavaScript("""
        (() => {
            const canvas = document.querySelector('canvas');
            if (!canvas || !canvas.getContext('webgl2') || !document.getElementById('loading').hidden
                || typeof window.tvAction !== 'function' || typeof window.tvAxes !== 'function') return false;
            if (\(checking ? "true" : "false")) {
                for (const key of ['down', 'tour', 'right']) window.tvAction(key);
                const guide = () => document.querySelector('.guide').textContent;
                if (!guide().includes('Enter') || guide().includes('Hold OK')) throw Error('Keyboard guide');
                window.skiesPadConnection(true);
                if (!guide().includes('Right stick')) throw Error('Gamepad guide');
                window.skiesPadConnection(false);
                if (!guide().includes('KEYBOARD')) throw Error('Keyboard fallback');
                for (const key of ['back', 'up', 'tour', 'up', 'tour', 'build', 'right', 'right']) window.tvAction(key);
                const panel = document.getElementById('order').textContent;
                if (!panel.includes('Armory') || !panel.includes('+4 defense')) throw Error(panel);
                window.tvAction('right');
                window.tvAction('right');
                const tower = document.getElementById('order').textContent;
                if (!tower.includes('Watchtower') || !tower.includes('+2 defense')) throw Error(tower);
                window.tvAction('back');
                const pad = (...actions) => actions.forEach(k => window.tvAction(k, true));
                const result = () => document.getElementById('order').textContent;
                const orderPicker = document.getElementById('orders');
                if (orderPicker.children.length !== 3 || orderPicker.getBoundingClientRect().top < innerHeight * .72) throw Error('Compact order picker');
                // Make P2 human for the handoff test.
                pad('back', 'down', 'tour', 'down', 'left', 'tour');
                // Build → Recruit → Send troops → End turn → Extra order
                pad('up', 'up', 'up', 'up');
                if (!orderPicker.querySelector('.chosen').textContent.includes('Extra order')) throw Error('Extra order');
                pad('down', 'down', 'down', 'down');
                pad('build', 'left', 'tour', 'tour', 'down', 'tour', 'tour');
                if (!result().includes('8 → 11 troops')) throw Error(result());
                pad('tour', 'lb', 'rb', 'map', 'recenter');
                window.tvAxes([100, 100, 100, 100, 100, 100, 100, 100]);
                window.tvAction('tour', false);
                if (!result().includes('Pass to P2')) throw Error(result());
                pad('back', 'down', 'tour', 'right', 'tour');
                if (!document.getElementById('stock').textContent.includes('CPU')) throw Error('CPU did not take over');
                pad('menu', 'down', 'tour', 'left', 'tour');
                if (!result().includes('Pass to P2')) throw Error('Human handoff missing');
                const island = () => document.querySelector('#labels .source').dataset.id;
                const incoming = island();
                pad('tour');
                if (island() !== incoming) throw Error('Handoff camera');
                if (document.getElementById('orders').hidden) throw Error('Turn locked');
                pad('back', 'down', 'down', 'down', 'tour', ...Array(6).fill('right'), 'down', 'tour', 'left');
                const picker = document.querySelector('#modal .selected').textContent;
                if (!picker.includes('Rounds') || !picker.includes('24')) throw Error(picker);
                pad('up', 'up', 'tour');
                if (!document.getElementById('title').textContent.includes('1 / 24')) throw Error('Round limit');
            }
            return canvas.width > 0 && canvas.height > 0;
        })()
        """) { [weak self] result, error in
            guard let self else { return }
            self.ready = result as? Bool == true
            if self.checking {
                if let error = error as NSError? { print(error.userInfo) }
                print("WebGL 2, input bridge, +4 Armory, Watchtower, Extra order, A-only handoff, CPU takeover and 24-round ten-player setup ready: \(self.ready). \(error?.localizedDescription ?? "")")
                exit(self.ready ? 0 : 1)
            }
            if !self.ready {
                let alert = NSAlert()
                alert.messageText = "Shattered Skies could not start"
                alert.informativeText = error?.localizedDescription ?? "WebGL 2 is required to render the islands."
                alert.runModal()
                return
            }
            self.window.makeFirstResponder(self.game)
            if self.timer == nil {
                self.timer = Timer.scheduledTimer(withTimeInterval: 1.0 / 60, repeats: true) { [weak self] _ in self?.poll() }
            }
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready = false
        webView.reload()
    }

    func poll() {
        guard ready, NSApp.isActive, window.isKeyWindow else { return }
        let controllers = GCController.controllers()
        if controllers.isEmpty && previous.isEmpty && !sendingAxes { return }
        var states: [ObjectIdentifier: Set<String>] = [:]
        var activeAxes: [Int] = []
        var actions: [String] = []
        for controller in controllers {
            guard let pad = controller.extendedGamepad else { continue }
            let id = ObjectIdentifier(controller)
            let buttons: [(String, Bool)] = [
                ("tour",pad.buttonA.isPressed), ("back",pad.buttonB.isPressed),
                ("seed",pad.buttonX.isPressed), ("map",pad.buttonY.isPressed),
                ("lb",pad.leftShoulder.isPressed), ("rb",pad.rightShoulder.isPressed),
                ("menu",pad.buttonMenu.isPressed), ("recenter",pad.rightThumbstickButton?.isPressed == true)
            ]
            let held = Set(buttons.filter { $0.1 }.map { $0.0 })
            states[id] = held
            // A already down when a controller connects is not a fresh press.
            let pressed = held.subtracting(previous[id] ?? held)
            actions.append(contentsOf: pressed)
            let samples: [Float] = [pad.leftThumbstick.xAxis.value, -pad.leftThumbstick.yAxis.value,
                        pad.rightThumbstick.xAxis.value, -pad.rightThumbstick.yAxis.value,
                        pad.leftTrigger.value, pad.rightTrigger.value,
                        pad.dpad.xAxis.value, -pad.dpad.yAxis.value]
            let axes: [Int] = samples.map { Int(($0 * 100).rounded()) }
            if axes.contains(where: { abs($0) > 8 }) { activeAxes = axes }
        }
        if previous.isEmpty != states.isEmpty {
            game.evaluateJavaScript("window.skiesPadConnection?.(\(!states.isEmpty))")
        }
        previous = states
        if !activeAxes.isEmpty || sendingAxes {
            if activeAxes != lastAxes || Date().timeIntervalSince(lastUpdate) > 0.15 {
                game.evaluateJavaScript("window.tvAxes(\(activeAxes))")
                lastUpdate = Date()
                lastAxes = activeAxes
            }
            sendingAxes = !activeAxes.isEmpty
        }
        // Y uses the stick direction from this same controller poll.
        for action in actions {
            game.evaluateJavaScript("window.tvAction('\(action)', true)")
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }
}

let delegate = Game()
let app = NSApplication.shared
app.setActivationPolicy(delegate.checking ? .prohibited : .regular)
app.delegate = delegate
app.run()
