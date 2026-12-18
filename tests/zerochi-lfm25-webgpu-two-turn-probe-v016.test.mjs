import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-lfm25-350m-webgpu-two-turn-probe-v016.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start);
const source = html.slice(start + startTag.length, end);

test("LFM2.5 v0.1.6 conservative two-turn probe JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe has correct v0.1.6 identity and pinned model", () => {
  assert.match(source, /const VERSION = '0\.1\.6-lfm25-350m-webgpu-two-turn-probe'/);
  assert.match(source, /LiquidAI\/LFM2\.5-350M-ONNX/);
  assert.match(source, /MODEL_REVISION = 'd11593f'/);
  assert.match(source, /ORT_VERSION = '1\.31\.1'/);
  assert.match(source, /TRANSFORMERS_VERSION = '4\.3\.2'/);
  assert.match(source, /executionProviders: \['webgpu'\]/);
  assert.match(source, /disable_specified_optimizers: 'ConstantFolding'/);
  assert.match(source, /new ort\.Tensor\('float16'/);
  assert.match(source, /num_logits_to_keep: numLogitsToKeep/);
});

test("two turns use a synthetic passphrase and a 12-token cap each", () => {
  assert.match(source, /EXPECTED_PASSPHRASE = '青いカモメ'/);
  assert.match(source, /MAX_TOKENS_PER_TURN = 12/);
  assert.match(source, /maxNewTokensPerTurn: MAX_TOKENS_PER_TURN/);
  assert.match(html, /合計最大24トークン/);
  assert.doesNotMatch(html, /合計最大48トークン/);
});

test("one ONNX session is reused and each turn gets fresh caches", () => {
  assert.equal((source.match(/InferenceSession\.create\(/g) || []).length, 1);
  assert.equal((source.match(/await session\.release\(\)/g) || []).length, 1);
  assert.match(source, /async function runTurn\(messages, turnKey\)/);
  assert.match(source, /const cache = \{\}/);
  assert.match(source, /sessionReusedForBothTurns = true/);
  assert.match(source, /freshCachePerTurn = true/);
  assert.match(source, /usedActualAssistantResponse = true/);
});

test("second turn receives the exact actual first-turn answer", () => {
  assert.match(source, /\{ role: 'assistant', content: answer1 \}/);
  assert.match(source, /answer2\.includes\(EXPECTED_PASSPHRASE\)/);
  assert.match(source, /contextRecallPassed/);
  assert.match(source, /runtimeBothTurnsNonEmpty/);
});

test("first-turn result is checkpointed and painted before second turn starts", () => {
  const saved = source.indexOf("saveReportToUrl('turn1_completed')");
  const painted = source.indexOf("requestAnimationFrame", saved);
  const secondTurn = source.indexOf("await runTurn(turn2Messages, 'turn2')", saved);
  assert.ok(saved >= 0 && painted > saved && secondTurn > painted);
  assert.match(source, /turnBoundaryYieldFrames = 2/);
});

test("URL recovery remains enabled", () => {
  assert.match(source, /const RECOVERY_PREFIX = '#trial0-result='/);
  assert.match(source, /CHECKPOINT_EVERY = 8/);
  assert.match(source, /restoreReportFromUrl\(\)/);
  assert.match(source, /restoredFromUrl = true/);
  assert.match(source, /clearBtn/);
});

test("probe does not access Core or persistent browser storage", () => {
  assert.match(source, /hf\.env\.useBrowserCache = false/);
  assert.doesNotMatch(source, /indexedDB\.(open|deleteDatabase)|caches\.(open|delete)|navigator\.storage|localStorage\.|sessionStorage\.|serviceWorker\.register|firebase\/|trial0-zerochi-core|Zerochi\.glb|backupPassword/i);
});
