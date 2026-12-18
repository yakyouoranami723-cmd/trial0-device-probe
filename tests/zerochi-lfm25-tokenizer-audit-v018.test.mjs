import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-lfm25-tokenizer-audit-v018.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start);
const source = html.slice(start + startTag.length, end);

test("v0.1.8 tokenizer audit JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("audit pins the exact model revision and Transformers.js version", () => {
  assert.match(source, /0\.1\.8-lfm25-tokenizer-audit/);
  assert.match(source, /LiquidAI\/LFM2\.5-350M-ONNX/);
  assert.match(source, /d11593fd9eb408e322667926656598896c2d5ff9/);
  assert.match(source, /@huggingface\/transformers@4\.3\.2/);
});

test("audit compares chat-template tokenization against both manual encode modes", () => {
  assert.match(source, /tokenize:false/);
  assert.match(source, /tokenize:true/);
  assert.match(source, /encode\(rendered,\{add_special_tokens:false\}\)/);
  assert.match(source, /tokenizer\.encode\(rendered\)/);
  assert.match(source, /templateEqualsManualNoSpecial/);
  assert.match(source, /templateEqualsManualDefault/);
  assert.match(source, /bosTokenCountInManualDefaultIds/);
});

test("audit covers direct prompt and user-assistant-user history", () => {
  assert.match(source, /key:'directControl'/);
  assert.match(source, /key:'turn1'/);
  assert.match(source, /key:'turn2WithActualPreviousExample'/);
  assert.match(source, /role:'assistant',content:'覚えました'/);
});

test("audit does not load ONNX or model weights", () => {
  assert.match(source, /mode:'tokenization_only_no_onnx_no_model_weights'/);
  assert.doesNotMatch(source, /onnxruntime-web|InferenceSession\.create|model_q4f16|model_q4f16\.onnx_data|254965760/);
  assert.match(source, /modelWeightUrlRequested:false/);
  assert.match(source, /onnxSessionCreated:false/);
});

test("audit disables persistent Transformers.js cache and avoids storage APIs", () => {
  assert.match(source, /hf\.env\.useBrowserCache = false/);
  assert.doesNotMatch(source, /indexedDB\.(open|deleteDatabase)|caches\.(open|delete)|navigator\.storage|localStorage\.|sessionStorage\.|serviceWorker\.register|firebase\/|trial0-zerochi-core|backupPassword/i);
});

test("audit result recovery is URL-fragment only", () => {
  assert.match(source, /const RECOVERY_PREFIX = '#trial0-tokenizer-audit='/);
  assert.match(source, /history\.replaceState/);
  assert.match(source, /restoredFromUrl/);
  assert.match(source, /clearBtn/);
});
