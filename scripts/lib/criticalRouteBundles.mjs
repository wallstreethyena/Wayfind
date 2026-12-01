import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const GZIP_LEVEL = 6;

export function measureCriticalRouteBundles(buildDirectory, manifest, budgets) {
  const pages = manifest?.pages;
  if (!pages || typeof pages !== "object") throw new Error("app-build-manifest pages are missing");
  if (budgets?.schemaVersion !== 1 || !Object.keys(budgets.routes ?? {}).length || !budgets.routes["/"]) {
    throw new Error("critical route budgets must include a version and the homepage");
  }

  const sizeByFile = new Map();
  function compressedSize(file) {
    if (!sizeByFile.has(file)) {
      const bytes = gzipSync(readFileSync(join(buildDirectory, file)), { level: GZIP_LEVEL }).length;
      sizeByFile.set(file, bytes);
    }
    return sizeByFile.get(file);
  }

  return Object.entries(budgets.routes).map(([route, { initialJsLimitKiB, initialJsTargetKiB }]) => {
    if (!route.startsWith("/") || (route !== "/" && route.endsWith("/"))
        || !Number.isSafeInteger(initialJsTargetKiB) || initialJsTargetKiB <= 0
        || (initialJsLimitKiB !== null && (!Number.isFinite(initialJsLimitKiB) || initialJsLimitKiB < initialJsTargetKiB))
        || (route === "/" && initialJsLimitKiB === null)) {
      throw new Error(`invalid performance budget for ${route}`);
    }

    const segments = route.split("/").filter(Boolean);
    const prefix = segments.length ? route : "";
    const pageEntry = `${prefix}/page`;
    if (!Array.isArray(pages[pageEntry]) || !pages[pageEntry].length
        || !Array.isArray(pages["/layout"]) || !pages["/layout"].length) {
      throw new Error(`missing initial asset entries for ${route}`);
    }

    const entries = ["/layout"];
    for (let index = 1; index <= segments.length; index += 1) {
      const layout = `/${segments.slice(0, index).join("/")}/layout`;
      if (Object.hasOwn(pages, layout)) entries.push(layout);
    }
    entries.push(pageEntry);
    const files = new Set();
    for (const entry of entries) {
      if (!Array.isArray(pages[entry])) throw new Error(`invalid build manifest entry ${entry}`);
      for (const file of pages[entry]) {
        if (typeof file !== "string") throw new Error(`invalid asset in build manifest entry ${entry}`);
        if (!file.endsWith(".js")) continue;
        if (!file.startsWith("static/chunks/") || file.split("/").includes("..")) {
          throw new Error(`unexpected JavaScript asset in build manifest entry ${entry}`);
        }
        files.add(file);
      }
    }
    if (!files.size) throw new Error(`no initial JavaScript assets for ${route}`);

    const initialJsBytes = [...files].reduce((total, file) => total + compressedSize(file), 0);
    const initialJsLimitBytes = initialJsLimitKiB === null ? null : initialJsLimitKiB * 1024;
    return {
      route,
      initialJsBytes,
      initialJsLimitBytes,
      initialJsTargetBytes: initialJsTargetKiB * 1024,
      assets: files.size,
      overLimit: initialJsLimitBytes !== null && initialJsBytes > initialJsLimitBytes,
    };
  });
}

export function formatCriticalRouteReport(routes, release) {
  return {
    schemaVersion: 1,
    release,
    compression: { encoding: "gzip", level: GZIP_LEVEL, zlib: process.versions.zlib },
    nodeVersion: process.version,
    routes,
  };
}
