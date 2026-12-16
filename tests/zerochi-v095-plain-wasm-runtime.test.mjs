import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-zerochi-core-v095-plain-wasm-runtime.html", import.meta.url), "utf8");
const open = '<script type="module">';
const start = html.indexOf(open);
const bodyStart = start + open.length;
const end = html.indexOf("</script>", bodyStart);
assert.ok(start >= 0 && end > bodyStart, "module script must exist");
const source = html.slice(bodyStart, end);

test("plain-WASM runtime candidate inline JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("candidate is visibly identified as v0.9.5 plain-WASM runtime test", () => {
  assert.match(html, /v0\.9\.5-plain-wasm-runtime/);
  assert.match(source, /v0\.9\.5-zerochi-core-plain-wasm-runtime/);
});

test("the candidate explicitly selects the non-Asyncify WASM and MJS assets", () => {
  assert.match(source, /ort-wasm-simd-threaded\.mjs/);
  assert.match(source, /ort-wasm-simd-threaded\.wasm/);
  assert.doesNotMatch(source, /plainWasmPaths=\{mjs:runtimeDist\+'ort-wasm-simd-threaded\.asyncify/);
  assert.match(source, /asyncifyDisabled:true/);
  assert.match(source, /wasm\.wasmPaths=plainWasmPaths/);
});

test("the runtime asset URL is built from the exact runtime version supplied by Transformers.js", () => {
  assert.match(source, /const ort=m\.env\.backends\?\.onnx,ortVersion=ort\?\.versions\?\.web,wasm=ort\?\.wasm/);
  assert.match(source, /onnxruntime-web@'\+ortVersion\+'\/dist\//);
  assert.match(source, /typeof ortVersion!=='string'\|\|!wasm/);
});

test("the override is applied before the model pipeline is created", () => {
  const init = source.indexOf("async function ensureLibrary()");
  const end = source.indexOf("const ENGINE_ADAPTERS", init);
  const ensure = source.slice(init, end);
  assert.ok(ensure.indexOf("wasm.wasmPaths=plainWasmPaths") > 0);
  assert.ok(ensure.indexOf("wasm.wasmPaths=plainWasmPaths") < ensure.indexOf("return m;"));
  const pipeline = source.indexOf("return m.pipeline(profile.task,profile.model");
  assert.ok(pipeline > end);
});

test("generation remains capped at eight tokens for a controlled runtime-only comparison", () => {
  assert.match(source, /maxNewTokens:8/);
  assert.match(source, /max_new_tokens:PROFILE\.maxNewTokens/);
  assert.match(source, /repetitionPenalty:1\.15/);
  assert.match(source, /noRepeatNgramSize:3/);
  assert.match(source, /maxGenerationsPerLoad:2/);
});

test("Transformers.js version and model identity stay unchanged", () => {
  assert.match(source, /@huggingface\/transformers@4\.3\.2/);
  assert.match(source, /model:'onnx-community\/SmolLM2-135M-Instruct-ONNX'/);
  assert.match(source, /dtype:'q4f16'/);
  assert.match(source, /device:'wasm'/);
  assert.match(source, /cacheKey:'trial0-smollm135-v060'/);
});

test("existing canonical PWA identity, database, and private vault are unchanged", () => {
  assert.match(source, /APP_MARKER='trial0-v083-canonical-pwa'/);
  assert.match(source, /EXPECTED_ID='e17e70bd-f0e6-4439-9168-ac6573c1c855'/);
  assert.match(source, /DB_NAME='trial0-zerochi-core-v090'/);
  assert.match(source, /storageEncrypted:true/);
  assert.match(source, /if\(!appOK\(\)\)/);
});

test("v0.9.5 diagnostics have a separate namespace", () => {
  assert.match(source, /trial0-zerochi-diagnostics-v095/);
  assert.doesNotMatch(source, /trial0-zerochi-diagnostics-v094/);
});

test("cumulative counters, heartbeat, and no-content diagnostic rules are retained", () => {
  assert.match(source, /generation_heartbeat:\['elapsedMs','hidden','jsHeapUsedBytes'\]/);
  assert.match(source, /saved\.totals\[key\]/);
  assert.match(source, /modelGenerations:diag\.modelGenerations/);
  assert.doesNotMatch(source, /generation_heartbeat:\[[^\]]*(user|answer|prompt|content)/i);
});

test("model cache preflight, fail-closed fetch filtering, backup, and GLB paths are preserved", () => {
  assert.match(source, /is_pipeline_cached_files/);
  assert.match(source, /必要なモデルファイルがすべてキャッシュ済みではありません。新たに取得しません。/);
  assert.match(source, /u\.origin!==location\.origin&&u\.hostname!=='cdn\.jsdelivr\.net'/);
  assert.match(source, /BACKUP_FORMAT='trial0-zerochi-encrypted-backup-v1'/);
  assert.match(source, /loadAsync\('\.\/Zerochi\.glb'\)/);
});

test("candidate changes only runtime WASM asset selection compared with v0.9.4", () => {
  assert.match(source, /repetitionPenalty:1\.15/);
  assert.match(source, /noRepeatNgramSize:3/);
  assert.match(source, /contextPairs:1/);
  assert.match(source, /maxGenerationsPerLoad:2/);
  assert.match(source, /maxNewTokens:8/);
});
