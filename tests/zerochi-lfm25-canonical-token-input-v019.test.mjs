import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-lfm25-350m-webgpu-canonical-token-input-v019.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start);
const source = html.slice(start + startTag.length, end);

test("LFM2.5 v0.1.9 canonical-token diagnostic JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe uses pinned model/runtime and correct version", () => {
  assert.match(source, /0\.1\.9-lfm25-350m-webgpu-canonical-token-input/);
  assert.match(source, /LiquidAI\/LFM2\.5-350M-ONNX/);
  assert.match(source, /MODEL_REVISION = 'd11593f'/);
  assert.match(source, /ORT_VERSION = '1\.31\.1'/);
  assert.match(source, /TRANSFORMERS_VERSION = '4\.3\.2'/);
  assert.match(source, /executionProviders: \['webgpu'\]/);
  assert.match(source, /disable_specified_optimizers: 'ConstantFolding'/);
  assert.match(source, /new ort\.Tensor\('float16'/);
});

test("model session is not created until tokenizer preflight has passed", () => {
  const preflight = source.indexOf("const preparedDirect = preparePrompt");
  const mark = source.indexOf("report.test.inputTokenizationPreflightPassed = true");
  const create = source.indexOf("InferenceSession.create(");
  assert.ok(preflight >= 0 && mark > preflight && create > mark);
  assert.match(source, /if \(inputIds\[0\] !== bosTokenId \|\| bosCount !== 1\)/);
  assert.match(source, /templateEqualsManualNoSpecial/);
  assert.match(source, /decodedPromptEqualsRenderedPrompt/);
});

test("all real inference prompts use apply_chat_template tokenized output", () => {
  assert.match(source, /tokenize: true,[\s\S]*?return_tensor: false,[\s\S]*?return_dict: false/);
  assert.match(source, /tokenizer\.encode\(prompt, \{ add_special_tokens: false \}\)/);
  assert.match(source, /const inputIds = prepared\.inputIds/);
  assert.doesNotMatch(source, /Array\.from\(tokenizer\.encode\(prompt\), Number\)/);
  assert.match(source, /tokenizationMethod = 'apply_chat_template_tokenize_true'/);
});

test("three checks share one session with bounded generation", () => {
  assert.match(source, /MAX_TOKENS_PER_TURN = 8/);
  assert.match(source, /MAX_TOTAL_TOKENS = 24/);
  assert.equal((source.match(/InferenceSession\.create\(/g) || []).length, 1);
  assert.equal((source.match(/await session\.release\(\)/g) || []).length, 1);
  assert.match(source, /sessionReusedForThreeChecks = true/);
  assert.match(source, /freshCachePerRun = true/);
  assert.match(source, /report\.test\.totalGeneratedTokens > MAX_TOTAL_TOKENS/);
});

test("history turn uses actual assistant answer and records role order", () => {
  assert.match(source, /\{ role: 'assistant', content: answer1 \}/);
  assert.match(source, /historyContainsExactTurn1Answer = turn2Messages\[1\]\.content === answer1/);
  assert.match(source, /messageRoles = messages\.map\(message => message\.role\)/);
});

test("URL-fragment recovery and no persistent personal storage remain", () => {
  assert.match(source, /const RECOVERY_PREFIX = '#trial0-result='/);
  assert.match(source, /CHECKPOINT_EVERY = 8/);
  assert.match(source, /restoreReportFromUrl\(\)/);
  assert.match(source, /indexedDBAccessed: false/);
  assert.match(source, /cacheStorageAccessed: false/);
  assert.match(source, /opfsAccessed: false/);
  assert.doesNotMatch(source, /indexedDB\.(open|deleteDatabase)|caches\.(open|delete)|navigator\.storage|localStorage\.|sessionStorage\.|firebase\/|trial0-zerochi-core|Zerochi\.glb|backupPassword/i);
});
