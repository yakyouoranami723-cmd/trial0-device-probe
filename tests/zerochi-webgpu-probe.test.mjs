import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../zerochi-webgpu-probe-v01.html", import.meta.url), "utf8");
const startTag = '<script>';
const start = html.indexOf(startTag);
const end = html.indexOf("</script>", start + startTag.length);
assert.ok(start >= 0 && end > start, "probe inline script must exist");
const source = html.slice(start + startTag.length, end);

test("WebGPU probe inline JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe performs no model/runtime download and no inference", () => {
  assert.doesNotMatch(source, /fetch\s*\(|import\s*\(|pipeline\s*\(|CreateMLCEngine|onnx|huggingface|webllm/i);
  assert.match(source, /requestAdapter/);
  assert.match(source, /requestDevice/);
  assert.match(source, /device\.destroy\(\)/);
});

test("probe reports limits/features without collecting user agent or personal data", () => {
  assert.match(source, /adapter\.features/);
  assert.match(source, /maxBufferSize/);
  assert.match(source, /secureContext/);
  assert.doesNotMatch(source, /userAgent|localStorage|indexedDB|sendBeacon|XMLHttpRequest/i);
});

test("probe clearly warns that success does not prove model feasibility", () => {
  assert.match(html, /モデルのロード可能性/);
  assert.match(html, /1\.5Bモデルが動く保証にはなりません/);
});
