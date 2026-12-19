import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-lfm25-350m-webgpu-sampler-compare-v020.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start);
const source = html.slice(start + startTag.length, end);

test("LFM2.5 v0.2.0 sampler comparison JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe uses pinned model, runtime, and version", () => {
  assert.match(source, /0\.2\.0-lfm25-350m-webgpu-sampler-compare/);
  assert.match(source, /LiquidAI\/LFM2\.5-350M-ONNX/);
  assert.match(source, /MODEL_REVISION = 'd11593f'/);
  assert.match(source, /ORT_VERSION = '1\.31\.1'/);
  assert.match(source, /TRANSFORMERS_VERSION = '4\.3\.2'/);
  assert.match(source, /executionProviders: \['webgpu'\]/);
  assert.match(source, /disable_specified_optimizers: 'ConstantFolding'/);
  assert.match(source, /new ort\.Tensor\('float16'/);
});

test("canonical tokenizer preflight remains before model session creation", () => {
  const preflight = source.indexOf("const preparedDirect = preparePrompt");
  const mark = source.indexOf("report.test.inputTokenizationPreflightPassed = true");
  const create = source.indexOf("InferenceSession.create(");
  assert.ok(preflight >= 0 && mark > preflight && create > mark);
  assert.match(source, /tokenize: true,[\s\S]*?return_tensor: false,[\s\S]*?return_dict: false/);
  assert.match(source, /tokenizer\.encode\(prompt, \{ add_special_tokens: false \}\)/);
  assert.match(source, /if \(inputIds\[0\] !== bosTokenId \|\| bosCount !== 1\)/);
  assert.match(source, /decodedPromptEqualsRenderedPrompt/);
});

test("three turn-2 comparisons reuse the exact same prepared prompt", () => {
  assert.match(source, /const preparedTurn2 = preparePrompt\(turn2Messages, 'turn2_actual'\)/);
  assert.match(source, /await runTurn\(preparedTurn2, 'turn2'\)/);
  assert.match(source, /await runTurn\(preparedTurn2, 'turn2SamplerA'/);
  assert.match(source, /await runTurn\(preparedTurn2, 'turn2SamplerB'/);
  assert.match(source, /historyContainsExactTurn1Answer = turn2Messages\[1\]\.content === answer1/);
  assert.match(source, /contextRecallGreedyPassed/);
  assert.match(source, /contextRecallSamplerAPassed/);
  assert.match(source, /contextRecallSamplerBPassed/);
});

test("model-card sampler parameters and seeded sampling are explicit", () => {
  assert.match(source, /SAMPLER_TEMPERATURE = 0\.1/);
  assert.match(source, /SAMPLER_TOP_K = 50/);
  assert.match(source, /SAMPLER_REPETITION_PENALTY = 1\.05/);
  assert.match(source, /function mulberry32\(seed\)/);
  assert.match(source, /function sampleToken\(logitsData, vocabSize, generatedTokens, random\)/);
  assert.match(source, /new Set\(generatedTokens\)/);
  assert.match(source, /Math\.exp\(value - maxLogit\)/);
  assert.match(source, /SAMPLER_SEED_A/);
  assert.match(source, /SAMPLER_SEED_B/);
});

test("five bounded generations share one ONNX session and use fresh caches", () => {
  assert.match(source, /MAX_TOKENS_PER_TURN = 8/);
  assert.match(source, /MAX_TOTAL_TOKENS = 40/);
  assert.equal((source.match(/await runTurn\(/g) || []).length, 5);
  assert.equal((source.match(/InferenceSession\.create\(/g) || []).length, 1);
  assert.equal((source.match(/await session\.release\(\)/g) || []).length, 1);
  assert.match(source, /sessionReusedForFiveChecks = true/);
  assert.match(source, /freshCachePerRun = true/);
  assert.match(source, /report\.test\.totalGeneratedTokens > MAX_TOTAL_TOKENS/);
});

test("URL recovery remains enabled and no persistent personal storage is accessed", () => {
  assert.match(source, /const RECOVERY_PREFIX = '#trial0-result='/);
  assert.match(source, /restoreReportFromUrl\(\)/);
  assert.match(source, /indexedDBAccessed: false/);
  assert.match(source, /cacheStorageAccessed: false/);
  assert.match(source, /opfsAccessed: false/);
  assert.doesNotMatch(source, /indexedDB\.(open|deleteDatabase)|caches\.(open|delete)|navigator\.storage|localStorage\.|sessionStorage\.|firebase\/|trial0-zerochi-core|Zerochi\.glb|backupPassword/i);
  assert.doesNotMatch(source, /location\.reload\(|location\.assign\(/);
});
