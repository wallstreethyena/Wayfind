import Capacitor
import PassKit
import UIKit

// A saved event also goes to Apple Wallet (owner, 2026-12-24). Called by
// lib/nativeWallet.js with the bytes of one signed pass.
//
// iOS 26 and later: iOS asks once whether Wayfind may add passes, and after a
// yes each saved event goes in by itself. Older iOS: Apple's Add sheet opens.
@objc(WayfindWalletPlugin)
public class WayfindWalletPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WayfindWalletPlugin"
    public let jsName = "WayfindWallet"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "add", returnType: CAPPluginReturnPromise)
    ]

    @objc public func add(_ call: CAPPluginCall) {
        guard let text = call.getString("pass"), let data = Data(base64Encoded: text), let pass = try? PKPass(data: data) else {
            call.reject("That is not a valid pass", "WALLET_BAD_PASS")
            return
        }
        // PKPassLibrary is not thread safe: everything below stays on main.
        DispatchQueue.main.async {
            guard PKPassLibrary.isPassLibraryAvailable(), PKAddPassesViewController.canAddPasses() else {
                call.resolve(["status": "skipped"])
                return
            }
            let library = PKPassLibrary()
            if library.containsPass(pass) {
                _ = library.replacePass(with: pass)
                call.resolve(["status": "present"])
                return
            }
            // A tap on Add to Wallet opens Apple's sheet, also after a no.
            if #available(iOS 26.0, *), call.getBool("sheet") != true {
                library.requestAuthorization(for: .backgroundAddPasses) { status in
                    DispatchQueue.main.async {
                        guard status == .authorized else {
                            // The person said no. Do not ask again on each save.
                            call.resolve(["status": "declined"])
                            return
                        }
                        PKPassLibrary().addPasses([pass]) { result in
                            call.resolve(["status": result == .didAddPasses ? "added" : "declined"])
                        }
                    }
                }
                return
            }
            guard let sheet = PKAddPassesViewController(pass: pass), let host = self.bridge?.viewController else {
                call.reject("Wallet is not available", "WALLET_UNAVAILABLE")
                return
            }
            host.present(sheet, animated: true) { call.resolve(["status": "shown"]) }
        }
    }
}
