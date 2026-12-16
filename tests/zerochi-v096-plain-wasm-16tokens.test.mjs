import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-zerochi-core-v096-plain-wasm-16tokens.html", import.meta.url), "utf8");
const open = '<script type="module">';
const start = html.indexOf(open);
const bodyStart = start + open.length;
const end = html.indexOf("</script>", bodyStart);
assert.ok(start >= 0 && end > bodyStart, "module script must exist");
const source = html.slice(bodyStart, end);

test("v0.9.6 inline JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("candidate has a unique v0.9.6 identity", () => {
  assert.match(html, /v0\.9\.6-plain-wasm-16tokens/);
  assert.match(source, /v0\.9\.6-zerochi-core-plain-wasm-16tokens/);
});

test("generation budget is 16 tokens", () => {
  assert.match(source, /maxNewTokens:16/);
  assert.match(source, /max_new_tokens:PROFILE\.maxNewTokens/);
});

test("plain WASM override remains exact and non-Asyncify", () => {
  assert.match(source, /ort-wasm-simd-threaded\.mjs/);
  assert.match(source, /ort-wasm-simd-threaded\.wasm/);
  assert.match(source, /asyncifyDisabled:true/);
  assert.match(source, /wasm\.wasmPaths=plainWasmPaths/);
  assert.doesNotMatch(source, /ort-wasm-simd-threaded\.asyncify\.wasm/);
});

test("runtime version is read dynamically and applied before pipeline init", () => {
  assert.match(source, /onnxruntime-web@'\+ortVersion\+'\/dist\//);
  const init=source.indexOf("async function ensureLibrary()");
  const ret=source.indexOf("wasm.wasmPaths=plainWasmPaths",init);
  const pipeline=source.indexOf("return m.pipeline(profile.task,profile.model");
  assert.ok(init>=0 && ret>init && pipeline>ret);
});

test("only the token budget changed from v0.9.5 inference profile", () => {
  assert.match(source, /model:'onnx-community\/SmolLM2-135M-Instruct-ONNX'/);
  assert.match(source, /device:'wasm'/);
  assert.match(source, /dtype:'q4f16'/);
  assert.match(source, /cacheKey:'trial0-smollm135-v060'/);
  assert.match(source, /repetitionPenalty:1\.15/);
  assert.match(source, /noRepeatNgramSize:3/);
  assert.match(source, /maxGenerationsPerLoad:2/);
  assert.match(source, /contextPairs:1/);
});

test("Transformers.js and ONNX Runtime runtime selection remain unchanged", () => {
  assert.match(source, /@huggingface\/transformers@4\.3\.2/);
  assert.match(source, /runtimeVersion:'4\.3\.2'/);
  assert.match(source, /trial0-zerochi-diagnostics-v096/);
});

test("diagnostics are isolated and track runtime path and generation heartbeat", () => {
  assert.match(source, /runtime_wasm_paths_selected:/);
  assert.match(source, /generation_heartbeat:\['elapsedMs','hidden','jsHeapUsedBytes'\]/);
  assert.match(source, /modelGenerations:diag\.modelGenerations/);
  assert.doesNotMatch(source, /trial0-zerochi-diagnostics-v095/);
  assert.doesNotMatch(source, /generation_heartbeat:\[[^\]]*(user|answer|prompt|content)/i);
});

test("canonical identity, database, encryption and backup formats are preserved", () => {
  assert.match(source, /APP_MARKER='trial0-v083-canonical-pwa'/);
  assert.match(source, /EXPECTED_ID='e17e70bd-f0e6-4439-9168-ac6573c1c855'/);
  assert.match(source, /DB_NAME='trial0-zerochi-core-v090'/);
  assert.match(source, /BACKUP_FORMAT='trial0-zerochi-encrypted-backup-v1'/);
  assert.match(source, /storageEncrypted:true/);
  assert.match(source, /loadAsync\('\.\/Zerochi\.glb'\)/);
});

test("cache preflight and external model-fetch blocker remain in force", () => {
  assert.match(source, /is_pipeline_cached_files/);
  assert.match(source, /必要なモデルファイルがすべてキャッシュ済みではありません。新たに取得しません。/);
  assert.match(source, /u\.origin!==location\.origin&&u\.hostname!=='cdn\.jsdelivr\.net'/);
});

test("v0.9.1 through v0.9.5 candidate source and diagnostic keys are not referenced", () => {
  assert.doesNotMatch(source, /trial0-zerochi-diagnostics-v095|trial0-zerochi-diagnostics-v094|trial0-zerochi-diagnostics-v093/);
});
