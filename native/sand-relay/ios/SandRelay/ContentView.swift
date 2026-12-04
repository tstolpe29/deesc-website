import SwiftUI
import WebKit

struct ContentView: View {
    @State private var failureMessage: String?
    @State private var loadID = UUID()

    var body: some View {
        ZStack {
            Color(red: 0.22, green: 0.153, blue: 0.122).ignoresSafeArea()
            GameWebView { message in
                failureMessage = message
            }
            .id(loadID)
            .ignoresSafeArea()

            if let failureMessage {
                VStack(spacing: 20) {
                    Image(systemName: "gamecontroller.fill").font(.system(size: 48))
                    Text("Unable to load Sand Relay").font(.title2.bold())
                    Text(failureMessage).multilineTextAlignment(.center)
                    Button("Reload game") {
                        self.failureMessage = nil
                        loadID = UUID()
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.orange)
                    HStack(spacing: 24) {
                        Link("Support", destination: URL(string: "https://deescproto.com/sand-relay/support.html")!)
                        Link("Privacy", destination: URL(string: "https://deescproto.com/sand-relay/privacy.html")!)
                    }
                    .font(.callout)
                    .tint(.orange)
                }
                .padding(32)
                .background(Color(red: 0.22, green: 0.153, blue: 0.122))
            }
        }
        .statusBarHidden(true)
    }
}

private struct GameWebView: UIViewRepresentable {
    let onFailure: (String) -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(onFailure: onFailure)
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.preferences.javaScriptCanOpenWindowsAutomatically = false
        let preferences = WKWebpagePreferences()
        preferences.allowsContentJavaScript = true
        configuration.defaultWebpagePreferences = preferences

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.scrollView.bounces = false
        webView.scrollView.alwaysBounceVertical = false
        webView.scrollView.alwaysBounceHorizontal = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.showsVerticalScrollIndicator = false
        webView.scrollView.showsHorizontalScrollIndicator = false
        // The web controls manage single-finger gestures; preserve manual pinch zoom.
        webView.scrollView.pinchGestureRecognizer?.isEnabled = true
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0.22, green: 0.153, blue: 0.122, alpha: 1)
        webView.scrollView.backgroundColor = webView.backgroundColor
        webView.allowsBackForwardNavigationGestures = false
        context.coordinator.webView = webView
        context.coordinator.observeLifecycle()

        guard let indexURL = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Game") else {
            DispatchQueue.main.async {
                onFailure("The offline game could not be found. Please reinstall Sand Relay or contact support.")
            }
            return webView
        }
        webView.loadFileURL(indexURL, allowingReadAccessTo: indexURL.deletingLastPathComponent())
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    static func dismantleUIView(_ uiView: WKWebView, coordinator: Coordinator) {
        coordinator.stopObserving()
        uiView.stopLoading()
        uiView.navigationDelegate = nil
        uiView.uiDelegate = nil
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        weak var webView: WKWebView?
        private let onFailure: (String) -> Void
        private var lifecycleObserver: NSObjectProtocol?

        init(onFailure: @escaping (String) -> Void) {
            self.onFailure = onFailure
        }

        func observeLifecycle() {
            lifecycleObserver = NotificationCenter.default.addObserver(
                forName: UIApplication.willResignActiveNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                self?.webView?.evaluateJavaScript("window.dispatchEvent(new Event('nativepause'));", completionHandler: nil)
            }
        }

        func stopObserving() {
            if let lifecycleObserver {
                NotificationCenter.default.removeObserver(lifecycleObserver)
            }
            lifecycleObserver = nil
        }

        deinit {
            stopObserving()
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.cancel)
                return
            }
            // Bundled pages stay local. Explicitly tapped web/email links open their system app.
            if url.isFileURL || url.scheme == "about" {
                decisionHandler(.allow)
            } else {
                if navigationAction.navigationType == .linkActivated,
                   ["https", "http", "mailto"].contains(url.scheme?.lowercased() ?? "") {
                    UIApplication.shared.open(url)
                }
                decisionHandler(.cancel)
            }
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if navigationAction.navigationType == .linkActivated,
               let url = navigationAction.request.url,
               ["https", "http", "mailto"].contains(url.scheme?.lowercased() ?? "") {
                UIApplication.shared.open(url)
            }
            return nil
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            handle(error)
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            handle(error)
        }

        private func handle(_ error: Error) {
            if (error as NSError).code != NSURLErrorCancelled {
                onFailure("The game couldn't load. Tap Reload game to try again.")
            }
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            onFailure("iOS cleared the game from memory. Your saved best score is still on this device.")
        }
    }
}
