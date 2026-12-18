import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-lfm25-350m-webgpu-probe-v011.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start, "probe module script must exist");
const source = html.slice(start + startTag.length, end);

test("LFM2.5 v0.1.1 probe JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe pins the same immutable model and runtime", () => {
  assert.match(source, /LiquidAI\/LFM2\.5-350M-ONNX/);
  assert.match(source, /MODEL_REVISION = 'd11593f'/);
  assert.match(source, /model_q4f16\.onnx/);
  assert.match(source, /model_q4f16\.onnx_data/);
  assert.match(source, /ORT_VERSION = '1\.31\.1'/);
  assert.match(source, /TRANSFORMERS_VERSION = '4\.3\.2'/);
});

test("probe supplies required num_logits_to_keep as int64 scalar one", () => {
  assert.match(source, /numLogitsToKeepInput: \{ type: 'int64', dims: \[\], value: 1 \}/);
  assert.match(source, /new ort\.Tensor\('int64', new BigInt64Array\(\[1n\]\), \[\]\)/);
  assert.match(source, /num_logits_to_keep: numLogitsToKeep/);
  assert.match(source, /await session\.run\(feeds\)/);
});

test("probe keeps WebGPU-only, cache-disabled, ConstantFolding-disabled boundaries", () => {
  assert.match(source, /executionProviders: \['webgpu'\]/);
  assert.match(source, /hf\.env\.useBrowserCache = false/);
  assert.match(source, /disable_specified_optimizers: 'ConstantFolding'/);
});

test("probe keeps short Japanese prompt and bounded greedy generation", () => {
  assert.match(source, /こんにちは。私はゼロちの開発者です/);
  assert.match(source, /maxNewTokens: 16/);
  assert.match(source, /generationMode: 'greedy_argmax_diagnostic'/);
  assert.match(source, /tokenizer\.decode/);
});

test("probe does not access personal Core, Vault, existing stores or service worker", () => {
  assert.doesNotMatch(source, /indexedDB\.(open|deleteDatabase)|caches\.(open|delete)|navigator\.storage|localStorage\.|sessionStorage\.|serviceWorker\.register|firebase\/|trial0-zerochi-core|Zerochi\.glb|backupPassword/i);
  assert.match(source, /zerochiCoreAccessed: false/);
  assert.match(source, /vaultAccessed: false/);
  assert.match(source, /existingModelCacheChanged: false/);
});

test("probe only starts on explicit click and releases the session in finally", () => {
  assert.match(source, /\$\('runBtn'\)\.addEventListener\('click', runProbe\)/);
  assert.match(source, /await session\.release\(\)/);
});
