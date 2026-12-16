import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-ort-webgpu-tiny-probe-v040.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start, "probe module script must exist");
const source = html.slice(start + startTag.length, end);

test("stable ORT WebGPU probe JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe pins stable ONNX Runtime Web 1.31.1 and matching Asyncify artifact", () => {
  assert.match(source, /const ORT_VERSION = '1\.31\.1'/);
  assert.match(source, /onnxruntime-web@\$\{ORT_VERSION\}\/dist\//);
  assert.match(source, /ort\.webgpu\.bundle\.min\.mjs/);
  assert.match(source, /ort-wasm-simd-threaded\.asyncify\.mjs/);
  assert.match(source, /ort-wasm-simd-threaded\.asyncify\.wasm/);
  assert.match(source, /stableRelease: true/);
  assert.doesNotMatch(source, /1\.31\.0-dev/);
});

test("probe uses only a tiny synthetic in-memory ONNX graph", () => {
  assert.match(source, /makeTinyReluModel/);
  assert.match(source, /Relu\(float32\[2\]\)/);
  assert.match(source, /weights: false/);
  assert.match(source, /externalData: false/);
  assert.match(source, /qwenModelDownloaded: false/);
  assert.match(source, /huggingFaceModelAccessed: false/);
  assert.match(source, /firebaseAccessed: false/);
  assert.match(source, /modelCacheChangedByProbe: false/);
  assert.match(source, /executionProviders: \['webgpu'\]/);
  assert.match(source, /expected: \[0, 2\]/);
});

test("probe does not access Zerochi personal storage, caches, identity or backup", () => {
  assert.doesNotMatch(source, /indexedDB|localStorage|sessionStorage|caches\.|navigator\.storage|serviceWorker\.register|sendBeacon|XMLHttpRequest/i);
  assert.doesNotMatch(source, /trial0-zerochi-core|Zerochi\.glb|personalId|identity|backupPassword/i);
});

test("probe reports stage, timings, WebGPU limits and releases the session", () => {
  assert.match(source, /failedStage/);
  assert.match(source, /timings\.singleInference/);
  assert.match(source, /shaderF16Advertised/);
  assert.match(source, /await session\.release\(\)/);
});
