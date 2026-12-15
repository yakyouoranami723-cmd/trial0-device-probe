import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
const core = readFileSync(new URL("../trial0-zerochi-core-v091.html", import.meta.url), "utf8");

test("existing PWA home page has an in-scope direct link to Zerochi Core", () => {
  assert.match(index, /href="\.\/trial0-zerochi-core-v091\.html"/);
  assert.match(index, /個体AI：ゼロち/);
  assert.match(core, /ROOT='\/trial0-device-probe\/'/);
  assert.match(core, /APP_MARKER='trial0-v083-canonical-pwa'/);
});

test("staged service worker source parses without executing browser APIs", () => {
  assert.doesNotThrow(() => new Script(sw));
});

test("service worker v07 precaches the Core HTML but not the large GLB", () => {
  assert.match(sw, /CACHE_NAME = 'trial0-phase0-shell-v07'/);
  assert.match(sw, /'\.\/trial0-zerochi-core-v091\.html'/);
  const shell = sw.match(/const SHELL_FILES = \[([^\]]+)\]/)?.[1] || "";
  assert.doesNotMatch(shell, /Zerochi\.glb/);
});

test("Zerochi GLB is cached separately after a successful fetch, not during install", () => {
  assert.match(sw, /ZEROCHI_ASSET_CACHE = 'trial0-zerochi-assets-v01'/);
  assert.match(sw, /url\.pathname\.endsWith\('\/Zerochi\.glb'\)/);
  assert.match(sw, /if \(response\.ok && response\.type !== 'opaque'\)/);
  assert.match(sw, /cache\.put\(request, response\.clone\(\)\)/);
});

test("PWA update retains old shell caches and does not delete model/runtime caches", () => {
  assert.match(sw, /Keep prior shell caches as rollback copies/);
  assert.doesNotMatch(sw, /caches\.delete\(/);
  assert.match(sw, /await currentCache\.match\(request\) \|\| await caches\.match\(request\)/);
});

test("manifest identity and installed-PWA scope remain unchanged", () => {
  assert.equal(manifest.id, "./");
  assert.equal(manifest.start_url, "./");
  assert.equal(manifest.scope, "./");
  assert.equal(manifest.display, "standalone");
});

test("the existing PWA exposes the isolated no-download WebGPU probe", () => {
  assert.ok(index.includes('href="./zerochi-webgpu-probe-v01.html"'));
  assert.ok(index.includes("WebGPU端末診断（モデルDLなし）"));
  assert.ok(sw.includes("'./zerochi-webgpu-probe-v01.html'"));
  const shellStart = sw.indexOf("const SHELL_FILES = ");
  const shellEnd = sw.indexOf(";", shellStart);
  const shellLine = shellStart >= 0 && shellEnd > shellStart ? sw.slice(shellStart, shellEnd) : "";
  assert.ok(shellLine.includes("zerochi-webgpu-probe-v01.html"));
  assert.ok(!shellLine.includes("Zerochi.glb"));
});

test("the Core and WebGPU probe both have a direct route back to the existing PWA home", () => {
  assert.ok(core.includes('<a href="./">診断トップへ戻る</a>'));
  const probeHtml = readFileSync(new URL("../zerochi-webgpu-probe-v01.html", import.meta.url), "utf8");
  assert.ok(probeHtml.includes('<a class="back" href="./">← 診断トップへ戻る</a>'));
});
