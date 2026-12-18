import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-lfm25-350m-webgpu-context-diagnostic-v017.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start);
const source = html.slice(start + startTag.length, end);

test("LFM2.5 v0.1.7 direct/context diagnostic JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe has correct v0.1.7 identity and pinned model", () => {
  assert.match(source, /const VERSION = '0\.1\.7-lfm25-350m-webgpu-context-diagnostic'/);
  assert.match(source, /LiquidAI\/LFM2\.5-350M-ONNX/);
  assert.match(source, /MODEL_REVISION = 'd11593f'/);
  assert.match(source, /ORT_VERSION = '1\.31\.1'/);
  assert.match(source, /TRANSFORMERS_VERSION = '4\.3\.2'/);
  assert.match(source, /executionProviders: \['webgpu'\]/);
  assert.match(source, /disable_specified_optimizers: 'ConstantFolding'/);
  assert.match(source, /new ort\.Tensor\('float16'/);
});

test("direct baseline and history recall are separate checks", () => {
  assert.match(source, /DIRECT_CONTROL_PROMPT = '合言葉は「青いカモメ」です。合言葉だけを一字一句そのまま答えてください。'/);
  assert.match(source, /directControlPassed = report\.test\.directControl\.containsExpectedPassphrase/);
  assert.match(source, /contextRecallPassed = answer2\.includes\(EXPECTED_PASSPHRASE\)/);
  assert.match(source, /renderedPrompt = prompt/);
  assert.match(source, /promptContainsExpectedPassphrase = prompt\.includes\(EXPECTED_PASSPHRASE\)/);
  assert.match(html, /合計最大36トークン/);
});

test("three bounded generations reuse one session with fresh cache per run", () => {
  assert.match(source, /MAX_TOKENS_PER_TURN = 12/);
  assert.match(source, /MAX_TOTAL_TOKENS = 36/);
  assert.equal((source.match(/InferenceSession\.create\(/g) || []).length, 1);
  assert.equal((source.match(/await session\.release\(\)/g) || []).length, 1);
  assert.match(source, /freshCachePerRun = true/);
  assert.match(source, /sessionReusedForThreeChecks = true/);
  assert.match(source, /const cache = \{\}/);
});

test("history run receives the exact prior user message and actual assistant response", () => {
  assert.match(source, /\{ role: 'assistant', content: answer1 \}/);
  assert.match(source, /historyContainsExactTurn1Answer = turn2Messages\[1\]\.content === answer1/);
  assert.match(source, /messageRoles = turn2Messages\.map\(message => message\.role\)/);
});

test("each intermediate result is checkpointed and yields render frames", () => {
  const directSaved = source.indexOf("saveReportToUrl('direct_control_completed')");
  const firstTurn = source.indexOf("await runTurn([{ role: 'user', content: TURN1_PROMPT }], 'turn1')");
  const firstSaved = source.indexOf("saveReportToUrl('turn1_completed')");
  const secondTurn = source.indexOf("await runTurn(turn2Messages, 'turn2')");
  assert.ok(directSaved >= 0 && firstTurn > directSaved);
  assert.ok(firstSaved >= 0 && secondTurn > firstSaved);
  assert.match(source, /directControlYieldFrames = 2/);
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
