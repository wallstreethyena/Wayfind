#!/usr/bin/env node
// STRUCTURAL-ONLY: Swift WKNavigationDelegate proxy in ios/App/App/SceneDelegate.swift cannot execute on the Linux CI host; unit-verified on macOS via Swift stdin driver; iOS Simulator/device runtime UNTESTED.
// test-ios-webkit-102-proxy.mjs — locks SceneDelegate's transparent
// WKNavigationDelegate forwarding proxy (shouldSuppressErrorPage +
// WayfindNavigationDelegateProxy) so external-handoff / cancellation errors
// (WebKitErrorDomain:102, NSURLErrorCancelled:-999) do not replace the live
// app with offline.html while genuine offline/network errors still do.
// Note: static/wiring check only — iOS Simulator/device runtime is UNTESTED.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) pass += 1;
  else { fail += 1; console.error("  FAIL: " + msg); }
};

const swiftBlock = (src, sigRe) => {
  const m = sigRe.exec(src);
  if (!m) return "";
  let i = src.indexOf("{", m.index + m[0].length - 1);
  if (i < 0) return "";
  const start = i;
  let depth = 0;
  for (; i < src.length; i += 1) {
    if (src[i] === "{") depth += 1;
    else if (src[i] === "}") {
      depth -= 1;
      if (depth === 0) return src.slice(start + 1, i);
    }
  }
  return "";
};

const sceneRaw = readFileSync(path.join(ROOT, "ios/App/App/SceneDelegate.swift"), "utf8");
const scene = sceneRaw.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const suppressBody = swiftBlock(scene, /func\s+shouldSuppressErrorPage\(\s*for\s+error:\s*Error\s*\)\s*->\s*Bool/);
const has102 = (b) => /nsError\.domain\s*==\s*"WebKitErrorDomain"\s*&&\s*nsError\.code\s*==\s*102/.test(b);
const has999 = (b) => /nsError\.domain\s*==\s*NSURLErrorDomain\s*&&\s*nsError\.code\s*==\s*NSURLErrorCancelled/.test(b);

ok(suppressBody.length > 0 && has102(suppressBody) && has999(suppressBody),
  "SceneDelegate.shouldSuppressErrorPage suppresses WebKitErrorDomain 102 and NSURLErrorCancelled (-999)");
const noOfflineSuppress = (b) => !/NSURLErrorNotConnectedToInternet|NSURLErrorTimedOut|NSURLErrorCannotFindHost|-1009|-1001|-1003/.test(b);
ok(noOfflineSuppress(suppressBody),
  "shouldSuppressErrorPage never suppresses genuine offline/network errors");
ok(!noOfflineSuppress(suppressBody.replace("NSURLErrorCancelled", "NSURLErrorNotConnectedToInternet")),
  "positive control: injecting NSURLErrorNotConnectedToInternet trips the offline-error absence check");
ok(!has102(suppressBody.replace("102", "999")),
  "red proof: dropping code 102 trips the suppression assertion");
ok(!has999(suppressBody.replace("NSURLErrorCancelled", "NSURLErrorTimedOut")),
  "red proof: dropping NSURLErrorCancelled trips the suppression assertion");

const proxyBody = swiftBlock(scene, /final\s+class\s+WayfindNavigationDelegateProxy:\s*NSObject,\s*WKNavigationDelegate/);
const hasForwarding = (b) =>
  /override\s+func\s+responds\(to\s+aSelector:/.test(b) &&
  /override\s+func\s+forwardingTarget\(for\s+aSelector:/.test(b);

ok(proxyBody.length > 0 && hasForwarding(proxyBody),
  "WayfindNavigationDelegateProxy implements responds(to:) and forwardingTarget(for:)");
ok(!hasForwarding(proxyBody.replace("forwardingTarget", "otherTarget")),
  "red proof: removing forwardingTarget trips the proxy assertion");
ok(/private\s+weak\s+var\s+target:\s*WKNavigationDelegate\?/.test(proxyBody),
  "WayfindNavigationDelegateProxy holds a weak target reference (no retain cycle)");

const provBody = swiftBlock(proxyBody, /func\s+webView\([^)]*didFailProvisionalNavigation[^)]*\)/);
const failBody = swiftBlock(proxyBody, /func\s+webView\([^)]*didFail\s+navigation:[^)]*\)/);
ok(/if\s+shouldSuppressErrorPage\(for:\s*error\)\s*\{\s*return\s*\}/.test(provBody) &&
   /target\?\.webView\?\(webView,\s*didFailProvisionalNavigation:/.test(provBody),
  "didFailProvisionalNavigation suppresses 102/-999 and forwards all other errors");
ok(/if\s+shouldSuppressErrorPage\(for:\s*error\)\s*\{\s*return\s*\}/.test(failBody) &&
   /target\?\.webView\?\(webView,\s*didFail:/.test(failBody),
  "didFail suppresses 102/-999 and forwards all other errors");

const didLoadBody = swiftBlock(scene, /override\s+func\s+capacitorDidLoad\(\)/);
const geoIdx = didLoadBody.indexOf("addUserScript(");
const proxyIdx = didLoadBody.indexOf("WayfindNavigationDelegateProxy(target:");
ok(geoIdx > 0 && proxyIdx > geoIdx &&
   /!\(currentDelegate\s+is\s+WayfindNavigationDelegateProxy\)/.test(didLoadBody) &&
   /navigationDelegateProxy\s*=\s*proxy/.test(didLoadBody) &&
   /webView\?\.navigationDelegate\s*=\s*proxy/.test(didLoadBody),
  "capacitorDidLoad retains and installs WayfindNavigationDelegateProxy once after geolocation addUserScript");

if (fail) {
  console.error(`test-ios-webkit-102-proxy: FAIL (${fail} of ${pass + fail} failed)`);
  process.exit(1);
}
console.log(`test-ios-webkit-102-proxy: OK (${pass} assertions; static/wiring check only, iOS Simulator/device runtime UNTESTED)`);
