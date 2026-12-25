#!/usr/bin/env node
// scripts/check-ios-widget-wiring.mjs: the Home Screen widget and the Apple
// Wallet plugin really ship inside the app. STRUCTURAL: Swift cannot run on the
// build host, so the pbxproj is resolved through its object graph and the Swift
// is read with comments stripped. The executed proof is the simulator run in
// docs/ios-app-store-handoff.md. Feed and pass run in test-widget-plans.mjs and
// test-wallet-pass.mjs.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readPlist } from "./lib/plistParse.mjs";

let n = 0;
const ok = (c, m) => { if (!c) { console.error("check-ios-widget-wiring: FAIL: " + m); process.exit(1); } n += 1; };
const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => readFileSync(path.join(REPO, p), "utf8");
const code = (p) => read(p).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
const { objects } = readPlist(path.join(REPO, "ios/App/App.xcodeproj/project.pbxproj"));
const target = (name) => Object.entries(objects).find(([, o]) => o.isa === "PBXNativeTarget" && o.name === name) || [];
const [, app] = target("App"), [widgetId, widget] = target("WayfindWidget");
ok(app && widget, "both targets exist");
const phases = (t) => t.buildPhases.map((id) => objects[id]);
const files = (phase) => (phase.files || []).map((id) => objects[id].fileRef);
const names = (t, isa) => phases(t).filter((p) => p.isa === isa).flatMap(files).map((id) => objects[id].path);

ok(phases(app).some((p) => p.isa === "PBXCopyFilesBuildPhase" && String(p.dstSubfolderSpec) === "13" && files(p).includes(widget.productReference)), "the app embeds the widget: without this step the download has no widget");
ok(app.dependencies.some((id) => objects[id].target === widgetId), "building the app builds the widget first");
for (const f of ["WayfindWidget.swift", "PlansFeed.swift", "PlansView.swift"]) ok(names(widget, "PBXSourcesBuildPhase").includes(f), f + " is compiled into the widget");
ok(names(widget, "PBXResourcesBuildPhase").includes("PrivacyInfo.xcprivacy"), "the widget carries its own privacy manifest");
ok(names(app, "PBXSourcesBuildPhase").includes("WayfindWalletPlugin.swift"), "the Wallet plugin is compiled into the app");
const configs = (t) => objects[t.buildConfigurationList].buildConfigurations.map((id) => objects[id]);
for (const c of configs(widget)) {
  const a = configs(app).find((x) => x.name === c.name).buildSettings, w = c.buildSettings;
  ok(w.PRODUCT_BUNDLE_IDENTIFIER.startsWith(a.PRODUCT_BUNDLE_IDENTIFIER + "."), c.name + ": the widget id sits under the app id, or Apple refuses the upload");
  ok(w.MARKETING_VERSION === a.MARKETING_VERSION && String(w.CURRENT_PROJECT_VERSION) === String(a.CURRENT_PROJECT_VERSION), c.name + ": app and widget carry one version and build number, or Apple refuses the upload");
}
const info = readPlist(path.join(REPO, "ios/App/WayfindWidget/Info.plist"));
ok(info.NSExtension.NSExtensionPointIdentifier === "com.apple.widgetkit-extension" && info.NSWidgetWantsLocation === true, "it is a widget and may use the location the app was given");

const scene = code("ios/App/App/SceneDelegate.swift");
ok(/bridge\?\.registerPluginInstance\(WayfindWalletPlugin\(\)\)/.test(scene), "the Wallet plugin is registered: an unregistered plugin fails without a word");
const js = code("lib/nativeWallet.js"), swift = code("ios/App/App/WayfindWalletPlugin.swift");
const jsName = (/jsName = "([^"]+)"/.exec(swift) || [])[1];
ok(jsName && js.includes(`registerPlugin("${jsName}")`) && js.includes(`isPluginAvailable("${jsName}")`), "the page and the app use one plugin name");
ok(/getBool\("sheet"\) != true/.test(swift) && /addSavedEventToWallet\(url, \{ sheet: true \}\)/.test(code("app/components/screens/Saved.js")), "the Add to Wallet button works after the person refused automatic adding");
const saved = code("lib/savedItems.js");
ok(/!error && item\.item_type === "event"[^{]*isNative\(\)\) \{\s*import\("\.\/nativeWallet\.js"\)/.test(saved), "every confirmed event save reaches Wallet from the one shared save");
ok(!/^import .*nativeWallet/m.test(saved), "website visitors never download the Wallet code");
const feed = code("ios/App/WayfindWidget/PlansFeed.swift");
ok(feed.includes("https://www.gowayfind.com/api/widget/plans"), "the widget reads the Wayfind feed");
ok((feed.match(/format: "%\.1f", c\.(?:latitude|longitude)/g) || []).length === 2, "the location leaves the phone rounded to one decimal, both numbers");
ok(!/readPlist/.test(feed) && !/WayfindWidget\/plans/.test(feed), "control: these probes can miss");
console.log(`check-ios-widget-wiring: OK (${n} checks)`);
