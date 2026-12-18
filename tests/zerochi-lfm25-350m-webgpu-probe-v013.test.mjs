import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-lfm25-350m-webgpu-probe-v013.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start);
const source = html.slice(start + startTag.length, end);

test("LFM2.5 v0.1.3 probe JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe pins same model and runtime", () => {
  assert.match(source, /LiquidAI\/LFM2\.5-350M-ONNX/);
  assert.match(source, /MODEL_REVISION = 'd11593f'/);
  assert.match(source, /model_q4f16\.onnx/);
  assert.match(source, /model_q4f16\.onnx_data/);
  assert.match(source, /ORT_VERSION = '1\.31\.1'/);
  assert.match(source, /TRANSFORMERS_VERSION = '4\.3\.2'/);
});


test("probe reports exact Q4F16 external weight size and correct MiB units", () => {
  assert.match(source, /expectedWeightFileBytes: 254965760/);
  assert.match(source, /expectedWeightFileApproxMiB: 243\.15/);
  assert.match(source, /254,965,760 bytes（約243\.15 MiB）/);
  assert.doesNotMatch(source, /255 MiB/);
});

test("probe uses float16 cache tensors for Q4F16 model", () => {
  assert.match(source, /cacheInputDtype: 'float16'/);
  assert.match(source, /typeof Float16Array === 'function'/);
  assert.match(source, /new ort\.Tensor\('float16', new Float16Array\(hiddenSize \* 3\)/);
  assert.match(source, /new ort\.Tensor\('float16', new Float16Array\(0\)/);
  assert.doesNotMatch(source, /new ort\.Tensor\('float32', new Float32Array\(hiddenSize \* 3\)/);
  assert.doesNotMatch(source, /new ort\.Tensor\('float32', new Float32Array\(0\)/);
});

test("probe keeps required int64 scalar and WebGPU-only path", () => {
  assert.match(source, /new ort\.Tensor\('int64', new BigInt64Array\(\[1n\]\), \[\]\)/);
  assert.match(source, /num_logits_to_keep: numLogitsToKeep/);
  assert.match(source, /executionProviders: \['webgpu'\]/);
  assert.match(source, /disable_specified_optimizers: 'ConstantFolding'/);
});

test("probe bounds generation to 64 tokens and remains explicit/cache isolated", () => {
  assert.match(source, /maxNewTokens: 64/);
  assert.ok(source.includes("$('runBtn').addEventListener('click', runProbe);"));
  assert.match(source, /hf\.env\.useBrowserCache = false/);
  assert.doesNotMatch(source, /indexedDB\.(open|deleteDatabase)|caches\.(open|delete)|navigator\.storage|localStorage\.|sessionStorage\.|serviceWorker\.register|firebase\/|trial0-zerochi-core|Zerochi\.glb|backupPassword/i);
  assert.match(source, /await session\.release\(\)/);
});
