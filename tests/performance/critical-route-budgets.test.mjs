import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { BUFFER_POLYFILL_PROBE } from "../../scripts/lib/clientBufferScan.mjs";

const require = createRequire(import.meta.url);
const repo = fileURLToPath(new URL("../../", import.meta.url));
const budgetPath = "ops/performance-budgets.json";
const homeAsset = "static/chunks/app/page-fixture.js";
const sharedAsset = "static/chunks/shared.js";
const guideLayout = "static/chunks/app/guides/layout.js";
const guideAsset = "static/chunks/app/guides/detail.js";
const assets = {
  [homeAsset]: "const home = 'has its own route chunk';",
  [sharedAsset]: "const shared = 'belongs in every route, once';",
  [guideLayout]: "const index = 'also belongs in the guide detail';",
  [guideAsset]: "const guide = 'content for this guide';",
};
const manifest = {
  pages: {
    "/layout": [sharedAsset],
    "/page": [homeAsset, sharedAsset],
    "/guides/layout": [guideLayout, sharedAsset],
    "/guides/[slug]/page": [guideAsset, sharedAsset, "static/css/detail.css"],
  },
};

const homePage = (css) => `<html><head><style>${css}</style></head><body></body></html>`;

function fixture(t, guideLimit = 1) {
  const dir = mkdtempSync(join(tmpdir(), "wayfind-bundle-gate-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  function write(relativePath, value) {
    const path = join(dir, relativePath);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, value);
  }
  function writeJson(relativePath, value) {
    write(relativePath, JSON.stringify(value));
  }

  for (const file of [
    "scripts/check-bundle.mjs",
    "scripts/check-function-size.mjs",
    "scripts/lib/browserRegexCompatibility.mjs",
    "scripts/lib/builtCssCheck.mjs",
    "scripts/lib/clientBufferScan.mjs",
    "scripts/lib/criticalRouteBundles.mjs",
    "scripts/lib/homeIsr.mjs",
  ]) {
    const destination = join(dir, file);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(repo, file), destination);
  }
  for (const [file, contents] of Object.entries(assets)) write(".next/" + file, contents);

  const real = JSON.parse(readFileSync(join(repo, budgetPath), "utf8"));
  writeJson(budgetPath, {
    ...real,
    routes: { "/": real.routes["/"], "/guides/[slug]": { initialJsLimitKiB: guideLimit, initialJsTargetKiB: 1 } },
  });
  writeJson(".next/app-build-manifest.json", manifest);
  writeJson(".next/prerender-manifest.json", { routes: { "/": { initialRevalidateSeconds: 3600 } } });
  writeJson(".next/next-minimal-server.js.nft.json", { version: 1, files: [] });
  write(".next/server/app/index.html", homePage(".wf-search-row{color:red}@media(min-width:900px){.wf-search-ask{color:red}}"));
  write("node_modules/next/dist/compiled/buffer/index.js", BUFFER_POLYFILL_PROBE);
  symlinkSync(dirname(require.resolve("typescript/package.json")), join(dir, "node_modules/typescript"), "dir");

  return {
    write,
    writeJson,
    run: () => spawnSync(process.execPath, ["scripts/check-bundle.mjs"], {
      cwd: dir,
      encoding: "utf8",
      env: { GITHUB_SHA: "bundle-fixture" },
    }),
    report: () => JSON.parse(readFileSync(join(dir, ".next/wayfind-critical-route-js.json"), "utf8")),
  };
}

test("the postbuild check reports the unique page and layout JavaScript for each route", (t) => {
  const build = fixture(t);
  const result = build.run();
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const report = build.report();
  assert.equal(report.release, "bundle-fixture");
  assert.equal(report.compression.level, 6);
  const home = report.routes.find(({ route }) => route === "/");
  const guide = report.routes.find(({ route }) => route === "/guides/[slug]");
  const gzipBytes = (file) => gzipSync(assets[file], { level: 6 }).length;
  assert.equal(home.initialJsBytes, gzipBytes(homeAsset) + gzipBytes(sharedAsset));
  assert.equal(guide.initialJsBytes, gzipBytes(guideAsset) + gzipBytes(guideLayout) + gzipBytes(sharedAsset));
  assert.equal(guide.assets, 3);
});

test("a stylesheet broken by the build, or a home page without its styles, fails the postbuild process", (t) => {
  const build = fixture(t);
  build.write(".next/server/app/index.html", homePage(".wf-search-row{color:red}.wf-search-ask{color:red}@media(min-width:900@media(max-width:899px){.a{color:red}}"));
  const broken = build.run();
  assert.equal(broken.status, 1, broken.stderr || broken.stdout);
  assert.match(broken.stderr, /broken CSS in the built pages/);
  build.write(".next/server/app/index.html", homePage(".other{color:red}"));
  const bare = build.run();
  assert.equal(bare.status, 1, bare.stderr || bare.stdout);
  assert.match(bare.stderr, /does not carry its search box styles/);
});

test("a measured route over its cap makes the real postbuild process exit nonzero", (t) => {
  const build = fixture(t);
  const payload = Array.from({ length: 128 }, (_, i) => createHash("sha256").update(String(i)).digest("hex")).join("");
  build.write(".next/" + guideAsset, `const fixture = "${payload}";`);
  const result = build.run();
  assert.equal(result.status, 1, result.stderr || result.stdout);
  assert.match(result.stderr, /\/guides\/\[slug\] initial JS exceeds its budget/);
  assert.equal(build.report().routes.find(({ route }) => route === "/guides/[slug]").overLimit, true);
});

test("a missing critical-route build entry fails the postbuild process", (t) => {
  const build = fixture(t);
  const incomplete = structuredClone(manifest);
  delete incomplete.pages["/guides/[slug]/page"];
  build.writeJson(".next/app-build-manifest.json", incomplete);
  const result = build.run();
  assert.equal(result.status, 1, result.stderr || result.stdout);
  assert.match(result.stderr, /missing initial asset entries for \/guides\/\[slug\]/);
});

test("the central budget cannot raise the existing homepage cap", (t) => {
  const build = fixture(t);
  const budget = JSON.parse(readFileSync(join(repo, budgetPath), "utf8"));
  budget.routes["/"].initialJsLimitKiB = 546;
  build.writeJson(budgetPath, budget);
  const result = build.run();
  assert.equal(result.status, 1, result.stderr || result.stdout);
  assert.match(result.stderr, /central homepage budget must match the existing 545 KiB ratchet/);
});

test("large shared JavaScript still fails the protected homepage cap", (t) => {
  const build = fixture(t, null);
  const payload = Array.from({ length: 20000 }, (_, i) => createHash("sha256").update(String(i)).digest("hex")).join("");
  build.write(".next/" + sharedAsset, `const fixture = "${payload}";`);
  const result = build.run();
  assert.equal(result.status, 1, result.stderr || result.stdout);
  assert.match(result.stderr, /first load JS .* > budget 545KB/);
  assert.equal(build.report().routes.find(({ route }) => route === "/").overLimit, true);
});
