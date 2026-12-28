#!/usr/bin/env bash
set -euo pipefail

: "${BASE:?Set BASE to the Wayfind origin to verify.}"
if [[ "$(uname -s)" != Darwin ]]; then
  echo "This check requires macOS, Xcode, and an iOS 26 simulator runtime." >&2
  exit 2
fi

guide_url=$(node -e '
  const origin = new URL(process.argv[1]);
  if (!["https:", "http:"].includes(origin.protocol) || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("BASE must be the Wayfind origin, such as https://www.gowayfind.com");
  }
  console.log(new URL("/new-years-in-florida?area=sarasota-bradenton&type=family&when=late#nye-listings", origin).href);
' "$BASE")

runtime=$(xcrun simctl list runtimes --json | node -e '
  const fs = require("node:fs");
  const { runtimes } = JSON.parse(fs.readFileSync(0, "utf8"));
  const runtime = runtimes
    .filter(item => item.isAvailable && item.identifier.startsWith("com.apple.CoreSimulator.SimRuntime.iOS-26-"))
    .sort((a, b) => b.version.localeCompare(a.version, "en", { numeric: true }))[0];
  if (!runtime) throw new Error("Install an iOS 26 simulator runtime in Xcode to run this check.");
  console.log(runtime.identifier);
')

project_dir=$(cd "$(dirname "$0")" && pwd)
scratch_dir=$(mktemp -d "${TMPDIR:-/tmp}/wayfind-mobile-safari.XXXXXXXX")
device=""
cleanup() {
  if [[ -n "$device" ]]; then
    xcrun simctl shutdown "$device" >/dev/null 2>&1 || true
    xcrun simctl delete "$device"
  fi
  rm -rf -- "$scratch_dir"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# A local build directory also avoids File Provider metadata breaking test signing.
cp -RX "$project_dir/SafariPin.xcodeproj" "$project_dir/Host.swift" "$project_dir/SafariPinUITests.swift" "$scratch_dir/"
device=$(xcrun simctl create "Wayfind Mobile Safari Regression" com.apple.CoreSimulator.SimDeviceType.iPhone-17 "$runtime")
xcrun simctl bootstatus "$device" -b
xcrun simctl openurl "$device" "$guide_url"
xcrun xcodebuild test \
  -project "$scratch_dir/SafariPin.xcodeproj" \
  -scheme SafariPin \
  -destination "platform=iOS Simulator,id=$device" \
  -derivedDataPath "$scratch_dir/build" \
  -parallel-testing-enabled NO \
  -testLanguage en -testRegion US \
  -test-timeouts-enabled YES -default-test-execution-time-allowance 180 \
  "ARCHS=$(uname -m)"
