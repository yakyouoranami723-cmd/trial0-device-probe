import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-zerochi-core-v094-stability-probe.html", import.meta.url), "utf8");
const open = '<script type="module">';
const start = html.indexOf(open);
const bodyStart = start + open.length;
const end = html.indexOf("</script>", bodyStart);
assert.ok(start >= 0 && end > bodyStart, "module script must exist");
const source = html.slice(bodyStart, end);

test("WASM stability probe inline JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("candidate is visibly identified as v0.9.4 stability probe", () => {
  assert.match(html, /v0\.9\.4-stability-probe/);
  assert.match(source, /v0\.9\.4-zerochi-core-wasm-stability-probe/);
});

test("probe uses an eight-token output ceiling, not a quality-test budget", () => {
  assert.match(source, /maxNewTokens:8/);
  assert.match(html, /安定性の切り分け用/);
  assert.match(html, /通常の回答品質を評価する版ではありません/);
});

test("the only generation control change from v0.9.3 is the output ceiling", () => {
  assert.match(source, /repetitionPenalty:1\.15/);
  assert.match(source, /noRepeatNgramSize:3/);
  assert.match(source, /repetition_penalty:PROFILE\.repetitionPenalty/);
  assert.match(source, /no_repeat_ngram_size:PROFILE\.noRepeatNgramSize/);
  assert.match(source, /do_sample:false/);
  assert.match(source, /contextPairs:1/);
  assert.match(source, /maxGenerationsPerLoad:2/);
});

test("generation call uses the profile token ceiling and records it", () => {
  assert.match(source, /max_new_tokens:PROFILE\.maxNewTokens/);
  assert.match(source, /generation_started:\['turnId','messages','maxNewTokens'\]/);
});

test("heartbeat is recorded without conversation content", () => {
  assert.match(source, /generation_heartbeat:\['elapsedMs','hidden','jsHeapUsedBytes'\]/);
  assert.match(source, /setInterval\(\(\)=>\{const heap=Number\(performance\.memory\?\.usedJSHeapSize\)/);
  assert.match(source, /clearInterval\(heartbeat\)/);
  assert.doesNotMatch(source, /generation_heartbeat:\[[^\]]*(user|answer|prompt|content)/i);
});

test("diagnostic totals persist across page reloads and retain legacy log recovery", () => {
  assert.match(source, /saved\.totals\[key\]/);
  assert.match(source, /modelLoads:diag\.modelLoads,modelGenerations:diag\.modelGenerations,interruptions:diag\.interruptions,restoreChecks:diag\.restoreChecks/);
  assert.match(source, /diagnostic_history_restored/);
});

test("diagnostics use a new namespace and cannot overwrite v0.9.3 logs", () => {
  assert.match(source, /trial0-zerochi-diagnostics-v094/);
});

test("existing individual database, model profile, and cache namespace are preserved", () => {
  assert.match(source, /DB_NAME='trial0-zerochi-core-v090'/);
  assert.match(source, /model:'onnx-community\/SmolLM2-135M-Instruct-ONNX'/);
  assert.match(source, /cacheKey:'trial0-smollm135-v060'/);
  assert.match(source, /id:'smollm2-135m-wasm-q4f16'/);
});

test("existing installed PWA identity gate is unchanged", () => {
  assert.match(source, /APP_MARKER='trial0-v083-canonical-pwa'/);
  assert.match(source, /EXPECTED_ID='e17e70bd-f0e6-4439-9168-ac6573c1c855'/);
  assert.match(source, /if\(!appOK\(\)\)/);
});

test("cache preflight and fail-closed behavior remain in place", () => {
  assert.match(source, /is_pipeline_cached_files/);
  const loadStart = source.indexOf("async function loadModel()");
  const loadEnd = source.indexOf("async function generateAnswer", loadStart);
  const load = source.slice(loadStart, loadEnd);
  assert.ok(load.indexOf("cacheCheck()") < load.indexOf("ENGINE.load(PROFILE)"));
  assert.match(load, /必要なモデルファイルがすべてキャッシュ済みではありません。新たに取得しません。/);
});

test("model fetches outside the existing origin and runtime CDN remain blocked", () => {
  assert.match(source, /u\.origin!==location\.origin&&u\.hostname!=='cdn\.jsdelivr\.net'/);
});

test("v0.9.3 source and diagnostics are not modified by the v0.9.4 candidate", () => {
  assert.match(source, /trial0-zerochi-diagnostics-v094/);
  assert.doesNotMatch(source, /trial0-zerochi-diagnostics-v093/);
});

test("diagnostic counters can be reconstructed from the retained event trail", () => {
  assert.match(source, /diag\.modelLoads=diag\.steps\.filter\(x=>x\.name==='model_loaded'\)\.length/);
  assert.match(source, /diag\.modelGenerations=diag\.steps\.filter\(x=>x\.name==='generation_started'\)\.length/);
  assert.match(source, /diag\.interruptions=diag\.steps\.reduce/);
});
