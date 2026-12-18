import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-lfm25-350m-webgpu-two-turn-probe-v015.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start);
const source = html.slice(start + startTag.length, end);

test("LFM2.5 v0.1.5 two-turn probe JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe has a unique, correct v0.1.5 report identity and pinned model", () => {
  assert.match(source, /const VERSION = '0\.1\.5-lfm25-350m-webgpu-two-turn-probe'/);
  assert.match(source, /LiquidAI\/LFM2\.5-350M-ONNX/);
  assert.match(source, /MODEL_REVISION = 'd11593f'/);
  assert.match(source, /ORT_VERSION = '1\.31\.1'/);
  assert.match(source, /TRANSFORMERS_VERSION = '4\.3\.2'/);
  assert.match(source, /executionProviders: \['webgpu'\]/);
  assert.match(source, /disable_specified_optimizers: 'ConstantFolding'/);
  assert.match(source, /new ort\.Tensor\('float16'/);
  assert.match(source, /num_logits_to_keep: numLogitsToKeep/);
});

test("two-turn prompts use a synthetic passphrase and bounded generation", () => {
  assert.match(source, /EXPECTED_PASSPHRASE = '青いカモメ'/);
  assert.match(source, /MAX_TOKENS_PER_TURN = 24/);
  assert.match(source, /TURN1_PROMPT/);
  assert.match(source, /TURN2_PROMPT/);
  assert.match(source, /maxNewTokensPerTurn: MAX_TOKENS_PER_TURN/);
  assert.match(html, /合計最大48トークン/);
});

test("one ONNX session is reused while every turn gets a fresh cache", () => {
  const creates = source.match(/InferenceSession\.create\(/g) || [];
  const releases = source.match(/session\.release\(\)/g) || [];
  assert.equal(creates.length, 1);
  assert.equal(releases.length, 1);
  assert.match(source, /async function runTurn\(messages, turnKey\)/);
  assert.match(source, /const cache = \{\}/);
  assert.match(source, /await runTurn\(\[\{ role: 'user', content: TURN1_PROMPT \}\], 'turn1'\)/);
  assert.match(source, /await runTurn\(turn2Messages, 'turn2'\)/);
  assert.match(source, /sessionReusedForBothTurns = true/);
  assert.match(source, /freshCachePerTurn = true/);
  assert.match(source, /usedActualAssistantResponse = true/);
});

test("turn two uses the actual first answer and separately scores context recall", () => {
  assert.match(source, /\{ role: 'assistant', content: answer1 \}/);
  assert.match(source, /answer2\.includes\(EXPECTED_PASSPHRASE\)/);
  assert.match(source, /contextRecallPassed/);
  assert.match(source, /runtimeBothTurnsNonEmpty/);
});

test("URL-fragment recovery and checkpoints remain enabled", () => {
  assert.match(source, /const RECOVERY_PREFIX = '#trial0-result='/);
  assert.match(source, /CHECKPOINT_EVERY = 8/);
  assert.match(source, /saveReportToUrl\(stage\)/);
  assert.match(source, /restoreReportFromUrl\(\)/);
  assert.match(source, /restoredFromUrl = true/);
  assert.match(source, /requestAnimationFrame/);
  assert.match(source, /clearBtn/);
});

test("probe does not access existing app or persistent browser storage", () => {
  assert.match(source, /hf\.env\.useBrowserCache = false/);
  assert.doesNotMatch(source, /indexedDB\.(open|deleteDatabase)|caches\.(open|delete)|navigator\.storage|localStorage\.|sessionStorage\.|serviceWorker\.register|firebase\/|trial0-zerochi-core|Zerochi\.glb|backupPassword/i);
  assert.match(source, /resultRecoveryUsesUrlFragment = true/);
});
