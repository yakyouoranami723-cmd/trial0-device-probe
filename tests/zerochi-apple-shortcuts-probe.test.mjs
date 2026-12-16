import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html = readFileSync(new URL("../trial0-zerochi-apple-shortcuts-probe.html", import.meta.url), "utf8");
const match = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(match, "inline script must exist");
const source = match[1];

test("Apple Shortcuts probe JavaScript parses", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("probe is bound to the canonical existing PWA", () => {
  assert.match(source, /EXPECTED_MARKER='trial0-v083-canonical-pwa'/);
  assert.match(source, /EXPECTED_ID='e17e70bd-f0e6-4439-9168-ac6573c1c855'/);
  assert.match(source, /const canLaunch=verified&&isPwa\(\)/);
});

test("only three fixed, non-personal test prompts can be passed to Shortcuts", () => {
  assert.match(source, /サメは魚類ですか/);
  assert.match(source, /サメの特徴を一つ/);
  assert.match(source, /Are sharks fish\?/);
  assert.match(source, /const prompt=prompts\[id\]/);
  assert.doesNotMatch(html, /name=["']userPrompt|id=["']userPrompt|自由入力欄/);
});

test("Shortcut URL uses Apple documented run-shortcut parameters", () => {
  assert.match(source, /shortcuts:\/\/run-shortcut\?/);
  assert.match(source, /name:SHORTCUT_NAME,input:'text',text:prompt/);
  assert.match(source, /Trial Zero On-Device Probe/);
});

test("page clearly instructs On-Device and excludes cloud/extension mode", () => {
  assert.match(html, /On-Device \/ デバイス上/);
  assert.match(html, /CloudやChatGPTなどのExtension Modelは選ばない/);
  assert.match(source, /onDeviceModeUserConfirmed:modeConfirmed/);
  assert.match(source, /if\(!modeConfirmed\)throw new Error/);
});

test("page does not access the Zerochi vault or model caches", () => {
  assert.doesNotMatch(source, /indexedDB\.open|caches\.open|caches\.delete|fetch\s*\(/);
  assert.doesNotMatch(source, /localStorage\.setItem|localStorage\.removeItem/);
  assert.doesNotMatch(source, /trial0-zerochi-core-v090/);
});

test("answers are held only in page memory and copied only by explicit user action", () => {
  assert.match(source, /answer-'\+id/);
  assert.match(source, /navigator\.clipboard\.writeText/);
  assert.doesNotMatch(source, /sendBeacon|XMLHttpRequest|WebSocket/);
  assert.match(html, /localStorage、ゼロちのVault、サーバーには保存しません/);
});

test("diagnostic report never includes identity, chat history, or user prompt text", () => {
  assert.match(source, /No person ID, private memory, chat history/);
  assert.doesNotMatch(source, /identity\.id|turns\.map|memories\.map/);
  assert.match(source, /promptId:id/);
});
