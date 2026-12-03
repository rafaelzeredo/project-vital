// Drives the app in the system WebKit engine (the engine Safari uses), at an
// iPhone-sized viewport, and saves a snapshot after every step. A small window
// appears at the right edge of the screen while it runs.
//   swift tests/webkit/harness.swift <url> <steps.js> <output-dir>
// steps.js is split on lines starting with "//#STEP <name>"; each chunk runs as
// the body of an async function and may `return` a value, which is printed.
import AppKit
import WebKit

let args = CommandLine.arguments
guard args.count >= 4 else { print("usage: harness.swift <url> <steps.js> <out-dir>"); exit(2) }
let url = URL(string: args[1])!
let source = try! String(contentsOfFile: args[2], encoding: .utf8)
let outDir = args[3]
try? FileManager.default.createDirectory(atPath: outDir, withIntermediateDirectories: true)

var steps: [(String, String)] = []
var name = "start", body = ""
for line in source.components(separatedBy: "\n") {
  if line.hasPrefix("//#STEP ") {
    if !body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { steps.append((name, body)) }
    name = String(line.dropFirst(8)).trimmingCharacters(in: .whitespaces); body = ""
  } else { body += line + "\n" }
}
if !body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { steps.append((name, body)) }

final class Runner: NSObject, WKNavigationDelegate {
  let web: WKWebView
  let window: NSWindow
  var index = 0
  var started = false

  override init() {
    let cfg = WKWebViewConfiguration()
    cfg.websiteDataStore = .nonPersistent()
    let capture = """
    window.__errs = [];
    window.addEventListener('error', e => window.__errs.push(String(e.message) + ' @' + (e.filename||'').split('/').pop() + ':' + e.lineno));
    window.addEventListener('unhandledrejection', e => window.__errs.push('rejection: ' + String(e.reason)));
    const ce = console.error; console.error = (...a) => { window.__errs.push('console.error: ' + a.join(' ')); ce(...a); };
    """
    cfg.userContentController.addUserScript(WKUserScript(source: capture, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 844), configuration: cfg)
    web.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
    // The window must really be on screen: WebKit suspends CSS animations and
    // requestAnimationFrame for views it considers hidden.
    let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    window = NSWindow(contentRect: NSRect(x: screen.maxX - 400, y: screen.minY + 10, width: 390, height: 844), styleMask: [.borderless], backing: .buffered, defer: false)
    super.init()
    window.contentView = web
    window.orderFrontRegardless()
    web.navigationDelegate = self
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    if started { return }
    started = true
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { self.next() }
  }

  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { print("NAVFAIL \(error)"); exit(1) }
  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { print("NAVFAIL \(error)"); exit(1) }

  func next() {
    if index >= steps.count { print("DONE"); exit(0) }
    let (name, js) = steps[index]
    web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
      switch result {
      case .success(let value):
        if let data = try? JSONSerialization.data(withJSONObject: ["step": name, "result": value], options: [.sortedKeys, .fragmentsAllowed]), let s = String(data: data, encoding: .utf8) { print(s) }
        else { print("{\"step\":\"\(name)\",\"result\":\"\(value)\"}") }
      case .failure(let error):
        print("{\"step\":\"\(name)\",\"FAILED\":\"\(error.localizedDescription) \((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? "")\"}")
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) {
        self.web.takeSnapshot(with: nil) { image, _ in
          if let tiff = image?.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff), let png = rep.representation(using: .png, properties: [:]) {
            let file = String(format: "%@/%02d-%@.png", outDir, self.index + 1, name)
            try? png.write(to: URL(fileURLWithPath: file))
          }
          self.index += 1
          self.next()
        }
      }
    }
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let runner = Runner()
runner.web.load(URLRequest(url: url))
DispatchQueue.main.asyncAfter(deadline: .now() + 240) { print("TIMEOUT"); exit(3) }
app.run()
