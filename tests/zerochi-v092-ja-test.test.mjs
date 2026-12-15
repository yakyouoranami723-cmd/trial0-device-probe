import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-zerochi-core-v092-ja-test.html", import.meta.url), "utf8");
const open = '<script type="module">';
const start = html.indexOf(open);
const bodyStart = start + open.length;
const end = html.indexOf("</script>", bodyStart);
assert.ok(start >= 0 && end > bodyStart, "module script must exist");
const source = html.slice(bodyStart, end);

test("Japanese test candidate inline JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("candidate is visibly identified as v0.9.2 Japanese response test", () => {
  assert.match(html, /v0\.9\.2-ja-test/);
  assert.match(source, /v0\.9\.2-zerochi-core-ja-test/);
});

test("system prompt requests concise natural Japanese instead of English", () => {
  assert.match(source, /Reply in Japanese/);
  assert.match(source, /natural, simple Japanese/);
  assert.doesNotMatch(source, /Answer the latest user message directly and briefly in English/);
});

test("generation budget is raised to 40 tokens while the two-answer cap remains", () => {
  assert.match(source, /maxNewTokens:40/);
  assert.match(source, /maxGenerationsPerLoad:2/);
  assert.match(source, /if\(generations>=PROFILE\.maxGenerationsPerLoad\)/);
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

test("cache inventory is checked before model initialization and cache misses fail closed", () => {
  assert.match(source, /is_pipeline_cached_files/);
  const loadStart = source.indexOf("async function loadModel()");
  const loadEnd = source.indexOf("async function generateAnswer", loadStart);
  const load = source.slice(loadStart, loadEnd);
  assert.ok(load.indexOf("cacheCheck()") < load.indexOf("ENGINE.load(PROFILE)"));
  assert.match(load, /必要なモデルファイルがすべてキャッシュ済みではありません。新たに取得しません。/);
});

test("model fetches outside the existing origin and runtime CDN are blocked", () => {
  assert.match(source, /u\.origin!==location\.origin&&u\.hostname!=='cdn\.jsdelivr\.net'/);
  assert.match(source, /blocked_remote_model_fetch/);
});
