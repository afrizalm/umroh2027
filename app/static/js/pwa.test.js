import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  UPDATE_MESSAGE,
  OFFLINE_FIRST_VISIT_MESSAGE,
  registerServiceWorker,
  showUpdatePrompt,
} from "./pwa.js";

const STATIC_DIR = path.dirname(fileURLToPath(import.meta.url));
const APP_STATIC = path.resolve(STATIC_DIR, "..");

// The update prompt must show this exact string (brief + plan).
test("update prompt message is exact", () => {
  assert.equal(UPDATE_MESSAGE, "Versi baru tersedia — muat ulang");
});

test("offline first-visit message is exact", () => {
  assert.equal(
    OFFLINE_FIRST_VISIT_MESSAGE,
    "Butuh internet saat pertama membuka aplikasi",
  );
});

test("showUpdatePrompt reveals the banner with the exact message", () => {
  const banner = { hidden: true };
  const message = { textContent: "" };
  showUpdatePrompt(banner, message);
  assert.equal(banner.hidden, false);
  assert.equal(message.textContent, "Versi baru tersedia — muat ulang");
});

test("registerServiceWorker registers /sw.js and shows the prompt on controllerchange", async () => {
  let registeredUrl = null;
  let controllerchangeHandler = null;
  const banner = { hidden: true };
  const message = { textContent: "" };
  const fakeNavigator = {
    serviceWorker: {
      register: async (url) => {
        registeredUrl = url;
        return { scope: "/" };
      },
    },
  };
  const fakeWindow = {
    addEventListener: (event, handler) => {
      if (event === "controllerchange") controllerchangeHandler = handler;
    },
  };
  const fakeDocument = {
    getElementById: (id) =>
      id === "update-prompt" ? banner : id === "update-message" ? message : null,
  };
  await registerServiceWorker({
    navigator: fakeNavigator,
    window: fakeWindow,
    document: fakeDocument,
  });
  assert.equal(registeredUrl, "/sw.js");
  assert.equal(typeof controllerchangeHandler, "function");
  controllerchangeHandler();
  assert.equal(banner.hidden, false);
  assert.equal(message.textContent, "Versi baru tersedia — muat ulang");
});

test("registerServiceWorker reports unsupported when no service worker API", async () => {
  const result = await registerServiceWorker({
    navigator: {},
    window: { addEventListener: () => {} },
    document: { getElementById: () => null },
  });
  assert.equal(result, "unsupported");
});

// ---- Static-asset checks: manifest, service worker, icons, shell ----

test("manifest.json has the required PWA fields and real icons", () => {
  const manifestPath = path.join(APP_STATIC, "manifest.json");
  assert.ok(existsSync(manifestPath), "static/manifest.json must exist");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.equal(manifest.name, "Panduan Umroh");
  assert.equal(manifest.short_name, "Umroh");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/");
  const sizes = manifest.icons.map((icon) => icon.sizes);
  assert.ok(sizes.includes("192x192"), "manifest needs a 192x192 icon");
  assert.ok(sizes.includes("512x512"), "manifest needs a 512x512 icon");
  for (const icon of manifest.icons) {
    assert.equal(icon.type, "image/png");
    const iconPath = path.join(APP_STATIC, icon.src.replace(/^\//, ""));
    assert.ok(existsSync(iconPath), `icon file must exist: ${icon.src}`);
    const header = readFileSync(iconPath).subarray(0, 8);
    assert.deepEqual(
      [...header],
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
      `${icon.src} must be a real PNG`,
    );
  }
});

test("sw.js has versioned cache umrah-v1 and a precache list that exists on disk", () => {
  const swPath = path.join(APP_STATIC, "sw.js");
  assert.ok(existsSync(swPath), "static/sw.js must exist");
  const sw = readFileSync(swPath, "utf8");
  assert.match(sw, /CACHE_VERSION\s*=\s*"v1"/);
  // Cache name is built as `umrah-${CACHE_VERSION}`, i.e. umrah-v1.
  assert.match(sw, /CACHE_NAME\s*=\s*`umrah-\$\{CACHE_VERSION\}`/);
  const match = sw.match(/PRECACHE_URLS\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(match, "sw.js must define PRECACHE_URLS");
  const urls = [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(urls.length > 0, "precache list must not be empty");
  // App shell, content JSON (via /api/*), and vendored Three.js.
  for (const required of [
    "/",
    "/index.html",
    "/style.css",
    "/app.js",
    "/vendor/three.min.js",
    "/api/guide",
    "/api/itinerary",
    "/api/doors",
    "/api/phrasebook",
  ]) {
    assert.ok(urls.includes(required), `precache list must include ${required}`);
  }
  for (const url of urls) {
    if (url.startsWith("/api/")) continue; // served by the Rust API, not a file
    const file = url === "/" ? "index.html" : url.replace(/^\//, "");
    assert.ok(
      existsSync(path.join(APP_STATIC, file)),
      `precached file must exist on disk: ${url}`,
    );
  }
});

test("sw.js routes live APIs network-first and carries the offline fallback message", () => {
  const sw = readFileSync(path.join(APP_STATIC, "sw.js"), "utf8");
  assert.ok(sw.includes("/api/chat"), "sw.js must handle /api/chat");
  assert.ok(sw.includes("/api/translate"), "sw.js must handle /api/translate");
  assert.ok(
    sw.includes("Butuh internet saat pertama membuka aplikasi"),
    "sw.js must carry the offline first-visit message",
  );
});

test("index.html links the manifest and carries the update prompt", () => {
  const html = readFileSync(path.join(APP_STATIC, "index.html"), "utf8");
  assert.ok(
    html.includes('rel="manifest"') && html.includes("manifest.json"),
    "index.html must link static/manifest.json",
  );
  assert.ok(html.includes('id="update-prompt"'), "index.html needs #update-prompt");
  assert.ok(html.includes('id="update-message"'), "index.html needs #update-message");
  assert.ok(html.includes("Muat ulang"), "update prompt needs a reload action");
});
