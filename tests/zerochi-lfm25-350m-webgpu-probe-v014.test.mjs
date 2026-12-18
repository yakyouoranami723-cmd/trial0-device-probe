import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-lfm25-350m-webgpu-probe-v014.html", import.meta.url), "utf8");
const startTag = '<script type="module">';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start);
const source = html.slice(start + startTag.length, end);

test("LFM2.5 v0.1.4 probe JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe retains the pinned 64-token LFM2.5 WebGPU configuration", () => {
  assert.match(source, /LiquidAI\/LFM2\.5-350M-ONNX/);
  assert.match(source, /MODEL_REVISION = 'd11593f'/);
  assert.match(source, /ORT_VERSION = '1\.31\.1'/);
  assert.match(source, /TRANSFORMERS_VERSION = '4\.3\.2'/);
  assert.match(source, /maxNewTokens: 64/);
  assert.match(source, /executionProviders: \['webgpu'\]/);
  assert.match(source, /cacheInputDtype: 'float16'/);
  assert.match(source, /new ort\.Tensor\('float16'/);
  assert.match(source, /num_logits_to_keep: numLogitsToKeep/);
});

test("model download start is checkpointed before the long session-creation await", () => {
  const start = source.indexOf("report.safety.modelDownloadStarted = true;");
  const save = source.indexOf("saveReportToUrl(stage);", start);
  const create = source.indexOf("session = await ort.InferenceSession.create", start);
  assert.ok(start >= 0 && save > start && create > save);
});

test("report is checkpointed into the current URL before session release", () => {
  assert.match(source, /const RECOVERY_PREFIX = '#trial0-result='/);
  assert.match(source, /history\.replaceState\(null, '', nextUrl\)/);
  assert.match(source, /saveReportToUrl\(stage\)/);
  assert.match(source, /saveReportToUrl\('completed'\)/);
  const finallyStart = source.indexOf("} finally {");
  const releaseAt = source.indexOf("await session.release()", finallyStart);
  const preRelease = source.slice(finallyStart, releaseAt);
  assert.ok(finallyStart >= 0 && releaseAt > finallyStart);
  assert.match(preRelease, /saveReportToUrl\(stage\)/);
  assert.match(preRelease, /requestAnimationFrame/);
});

test("recovery uses checkpoints during generation and restores after reload", () => {
  assert.match(source, /CHECKPOINT_EVERY = 8/);
  assert.match(source, /report\.test\.partialOutputText/);
  assert.match(source, /restoreReportFromUrl\(\)/);
  assert.match(source, /location\.hash\.startsWith\(RECOVERY_PREFIX\)/);
  assert.match(source, /restoredFromUrl = true/);
  assert.match(source, /unverified_after_reload/);
  assert.match(source, /clearBtn/);
});

test("diagnostic still avoids Core and persistent browser storage", () => {
  assert.match(source, /hf\.env\.useBrowserCache = false/);
  assert.doesNotMatch(source, /indexedDB\.(open|deleteDatabase)|caches\.(open|delete)|navigator\.storage|localStorage\.|sessionStorage\.|serviceWorker\.register|firebase\/|trial0-zerochi-core|Zerochi\.glb|backupPassword/i);
  assert.match(source, /resultRecoveryUsesUrlFragment = true/);
});

test("result clear control removes only the diagnostic URL fragment", () => {
  assert.match(source, /clearBtn.*addEventListener/s);
  assert.match(source, /history\.replaceState\(null, '', location\.pathname \+ location\.search\)/);
});
