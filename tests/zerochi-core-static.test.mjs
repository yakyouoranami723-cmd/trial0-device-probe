import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script, runInNewContext } from "node:vm";

const html = readFileSync(new URL("../trial0-zerochi-core-v091.html", import.meta.url), "utf8");
const moduleOpen = '<script type="module">';
const moduleStart = html.indexOf(moduleOpen);
const moduleBodyStart = moduleStart + moduleOpen.length;
const moduleEnd = html.indexOf("</script>", moduleBodyStart);
const importMapOpen = '<script type="importmap">';
const importMapStart = html.indexOf(importMapOpen);
const importMapBodyStart = importMapStart + importMapOpen.length;
const importMapEnd = html.indexOf("</script>", importMapBodyStart);
assert.ok(moduleStart >= 0 && moduleEnd > moduleBodyStart, "module script must exist");
assert.ok(importMapStart >= 0 && importMapEnd > importMapBodyStart, "import map must exist");
const source = html.slice(moduleBodyStart, moduleEnd);
const importMapText = html.slice(importMapBodyStart, importMapEnd);

test("inline JavaScript parses without executing the app", () => {
  assert.doesNotThrow(() => new Script(source));
});

test("import map is valid JSON and pins Three.js 0.160.1", () => {
  const map = JSON.parse(importMapText);
  assert.equal(map.imports.three, "https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js");
  assert.equal(map.imports["three/addons/"], "https://cdn.jsdelivr.net/npm/three@0.160.1/examples/jsm/");
});

test("HTML IDs are unique and every literal DOM reference resolves", () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(x => x[1]);
  assert.equal(new Set(ids).size, ids.length, "duplicate DOM IDs found");
  const refs = [...source.matchAll(/\$\('([^']+)'\)/g)].map(x => x[1]);
  const missing = [...new Set(refs)].filter(id => !ids.includes(id));
  assert.deepEqual(missing, []);
});

test("the existing installed-PWA identity gate is preserved", () => {
  assert.match(source, /APP_MARKER='trial0-v083-canonical-pwa'/);
  assert.match(source, /EXPECTED_ID='e17e70bd-f0e6-4439-9168-ac6573c1c855'/);
  assert.match(source, /if\(!appOK\(\)\)/);
});

test("missing encryption key plus existing rows fails closed before key creation", () => {
  const start = source.indexOf("async function initVault()");
  const end = source.indexOf("function renderChat()", start);
  assert.ok(start >= 0 && end > start);
  const init = source.slice(start, end);
  const guard = init.indexOf("vault_key_missing_with_data");
  const keyCreation = init.indexOf("crypto.subtle.generateKey");
  assert.ok(guard >= 0);
  assert.ok(keyCreation > guard, "new key must not be generated before orphan-data check");
  assert.match(init, /getAll\('turns'\).*getAll\('memories'/s);
});

test("diagnostic history persists locally, is bounded, and uses an allowlist", () => {
  assert.match(source, /DIAG_STORAGE_KEY='trial0-zerochi-diagnostics-v091'/);
  assert.match(source, /DIAG_LIMIT=55/);
  assert.match(source, /restoreDiagnosticHistory\(\)/);
  assert.match(source, /localStorage\.setItem\(DIAG_STORAGE_KEY/);
  assert.match(source, /generation_started:\['turnId','messages'\]/);
  assert.doesNotMatch(source, /generation_started:\[[^\]]*(?:user|prompt|answer|content|text)[^\]]*\]/);
});

test("model loading requires the pre-existing cache and refuses a cache miss", () => {
  assert.match(source, /is_pipeline_cached_files/);
  assert.match(source, /if\(u\.origin!==location\.origin&&u\.hostname!=='cdn\.jsdelivr\.net'\)/);
  const start = source.indexOf("async function loadModel()");
  const end = source.indexOf("async function generateAnswer", start);
  const load = source.slice(start, end);
  assert.ok(load.indexOf("cacheCheck()") < load.indexOf("ENGINE.load(PROFILE)"));
  assert.match(load, /必要なモデルファイルがすべてキャッシュ済みではありません。新たに取得しません。/);
});

test("model generation cap remains two replies per load", () => {
  assert.match(source, /maxGenerationsPerLoad:2/);
  assert.match(source, /if\(generations>=PROFILE\.maxGenerationsPerLoad\)/);
});

test("diagnostic event allowlist excludes message and memory content", () => {
  assert.match(html, /会話本文・AI回答・長期記憶・パスフレーズは記録しない/);
  assert.match(source, /const fields=DIAG_FIELDS\[name\]\|\|\[\]/);
  assert.doesNotMatch(source, /diagnostic\('generation_started',\{[^}]*user:/);
  assert.doesNotMatch(source, /diagnostic\('memory_saved',\{[^}]*value:/);
});

test("backup payload validation rejects malformed base64 and oversized records", () => {
  assert.match(source, /function strictBackupBytes/);
  assert.match(source, /function validateBackupIdentity/);
  assert.match(source, /function validateBackupTurn/);
  assert.match(source, /function validateBackupMemory/);
  assert.match(source, /turns.length>10000/);
  assert.match(source, /memories.length>5000/);
});

test("restore writes identity, conversations and memories in one transaction", () => {
  const start = source.indexOf("function commitRestoreTransaction(");
  const end = source.indexOf("async function applyRestore()", start);
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);
  assert.match(fn, /db.transaction\(\['vault','turns','memories'\],'readwrite'\)/);
  assert.match(fn, /getAllKeys\(\)/);
  assert.match(fn, /objectStore\('turns'\)\.add\(/);
  assert.match(fn, /objectStore\('memories'\)\.add\(/);
  assert.match(fn, /別個体の復元先に既存データが見つかりました/);
});

test("restore encrypts all records before opening the write transaction", () => {
  const start = source.indexOf("async function applyRestore()");
  const end = source.indexOf("function viewDiagnostics()", start);
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);
  assert.ok(fn.indexOf("for(const t of missingT)") < fn.indexOf("commitRestoreTransaction("));
  assert.ok(fn.indexOf("for(const m of missingM)") < fn.indexOf("commitRestoreTransaction("));
  assert.ok(fn.indexOf("await seal(source.identity)") < fn.indexOf("commitRestoreTransaction("));
  assert.match(fn, /保存トランザクションは完了前に中断され/);
});

test("memory visibility changes are persisted before mutating the in-memory row", () => {
  const start = source.indexOf("toggle.onclick=async()");
  const end = source.indexOf("const remove=", start);
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);
  assert.match(fn, /const next=\{\.\.\.m,active:!m\.active\}/);
  assert.ok(fn.indexOf("await saveRecord('memories',next)") < fn.indexOf("Object.assign(m,next)"));
});


test("discarding an interrupted turn persists before changing in-memory state", () => {
  const start = source.indexOf("$('discardPending').addEventListener");
  const end = source.indexOf("$('addMemory').addEventListener", start);
  assert.ok(start >= 0 && end > start);
  const handler = source.slice(start, end);
  assert.ok(handler.indexOf("await saveRecord('turns',next)") < handler.indexOf("Object.assign(t,next)"));
  assert.match(handler, /catch\(e\)/);
  assert.match(handler, /中断状態は変更していません/);
  assert.match(source, /turn_held:\[\]/);
});

test("restore reports whether the atomic transaction committed before a later UI reload error", () => {
  const start = source.indexOf("async function applyRestore()");
  const end = source.indexOf("function viewDiagnostics()", start);
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);
  assert.match(fn, /let committed=false/);
  assert.ok(fn.indexOf("await commitRestoreTransaction") < fn.indexOf("committed=true"));
  assert.ok(fn.indexOf("committed=true") < fn.indexOf("diagnostic\('backup_imported'"));
  assert.match(fn, /復元データは端末内へ保存済みですが、画面への再読込に失敗しました/);
});

test("encrypted backup validation preserves the held-turn timestamp", () => {
  assert.match(source, /\['startedAt','finishedAt','interruptedAt','heldAt'\]/);
});

test("failed retry persistence remains visible as an interrupted turn", () => {
  const start = source.indexOf("if(isRetry){");
  const end = source.indexOf("const t={id:crypto.randomUUID()", start);
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);
  assert.match(fn, /catch\(e\)/);
  assert.match(fn, /t\.state='interrupted'/);
  assert.match(fn, /再送を開始できませんでした/);
});


test("avatar teardown nulls the active instance first and retries renderer disposal on failure", () => {
  const start = source.indexOf("async function stopAvatar()");
  const end = source.indexOf("function greetAvatar()", start);
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);
  assert.ok(fn.indexOf("avatar=null") < fn.indexOf("current.stop()"));
  assert.match(fn, /current\.renderer\?\.dispose\(\)/);
  assert.match(fn, /current\.renderer\?\.forceContextLoss\?\.\(\)/);
  assert.match(fn, /diagnostic\('avatar_release_error'/);
});

test("maintenance failures are recorded using privacy-safe diagnostic fields", () => {
  for (const event of [
    "storage_estimate_failed", "backup_creation_failed", "restore_preview_failed",
    "memory_save_failed", "memory_visibility_failed", "memory_delete_failed",
    "avatar_load_failed", "avatar_release_error", "turn_hold_failed"
  ]) {
    assert.match(source, new RegExp(event + ":\\['error'\\]"));
  }
  assert.match(source, /restore_failed:\['committed','error'\]/);
  assert.match(source, /diagnostic\('storage_estimate_failed',\{error:shortErr\(e\)\}\)/);
  assert.match(source, /diagnostic\('restore_failed',\{committed,error:shortErr\(e\)\}\)/);
  assert.doesNotMatch(source, /(?:storage_estimate_failed|backup_creation_failed|restore_preview_failed):\[[^\]]*(?:user|prompt|answer|content|text)[^\]]*\]/);
});

test("failed avatar loading releases a partially created WebGL renderer", () => {
  const start = source.indexOf("async function showAvatar()");
  const end = source.indexOf("async function stopAvatar()", start);
  assert.ok(start >= 0 && end > start);
  const fn = source.slice(start, end);
  assert.match(fn, /let renderer=null/);
  assert.match(fn, /renderer\.dispose\(\)/);
  assert.match(fn, /renderer\.forceContextLoss\?\.\(\)/);
  assert.match(fn, /finally\{busy=false;renderEngine\(\);\}/);
});


test("model cache UI reports actual cached and required file counts", () => {
  assert.match(source, /files\.filter\(x=>x\?\.cached===true\)\.length/);
  assert.match(source, /cached\+'\/'\+total/);
  assert.doesNotMatch(source, /5\/5 認識/);
});

test("model cache check fails closed on missing or malformed file inventories and logs missing file names", () => {
  assert.match(source, /const validFiles=files\.length>0&&files\.every\(x=>typeof x\?\.file==='string'&&typeof x\?\.cached==='boolean'\)/);
  assert.match(source, /result\?\.allCached===true&&validFiles&&cached===total/);
  assert.match(source, /model_cache_check_finished:\['allCached','cached','total','missingFiles'\]/);
  assert.match(source, /missingFiles=files\.filter\(x=>x\?\.cached!==true\)\.map\(x=>x\.file\)\.slice\(0,10\)/);
  assert.match(source, /必要ファイル一覧を確認できず・起動拒否/);
});


function makeCacheCheckHarness(cacheResult, cacheError = null) {
  const start = source.indexOf("async function cacheCheck()");
  const end = source.indexOf("async function releaseModel()", start);
  assert.ok(start >= 0 && end > start);
  const logs = [];
  const status = { textContent: "" };
  const sandbox = {
    ENGINE: { cache: async () => { if (cacheError) throw cacheError; return cacheResult; } },
    PROFILE: { id: "test-profile" },
    diag: {},
    diagnostic: (name, details) => logs.push({ name, details }),
    shortErr: (error) => String(error?.message || error),
    $: () => status
  };
  runInNewContext(source.slice(start, end) + "\nglobalThis.testApi=cacheCheck;", sandbox);
  return { run: sandbox.testApi, logs, status, diag: sandbox.diag };
}

test("cache check rejects empty file inventories even if allCached is true", async () => {
  const h = makeCacheCheckHarness({ allCached: true, files: [] });
  assert.equal(await h.run(), false);
  assert.equal(h.diag.cacheReady, false);
  assert.match(h.status.textContent, /必要ファイル一覧を確認できず/);
  assert.equal(JSON.stringify(h.logs.at(-1).details), JSON.stringify({ allCached: false, cached: 0, total: 0, missingFiles: [] }));
});


test("cache check allows loading only when every required file is confirmed cached", async () => {
  const h = makeCacheCheckHarness({
    allCached: true,
    files: [
      { file: "config.json", cached: true },
      { file: "onnx/model_q4.onnx", cached: true }
    ]
  });
  assert.equal(await h.run(), true);
  assert.equal(h.diag.cacheReady, true);
  assert.match(h.status.textContent, /2\/2 ファイル認識・全保存済み/);
  assert.equal(h.logs.at(-1).details.allCached, true);
});

test("cache check rejects malformed per-file status", async () => {
  const h = makeCacheCheckHarness({
    allCached: true,
    files: [{ file: "config.json", cached: "true" }]
  });
  assert.equal(await h.run(), false);
  assert.equal(h.diag.cacheReady, false);
  assert.match(h.status.textContent, /必要ファイル一覧を確認できず/);
});

test("cache check rejects partial cache and records missing model file names", async () => {
  const h = makeCacheCheckHarness({
    allCached: true,
    files: [
      { file: "config.json", cached: true },
      { file: "onnx/model_q4.onnx", cached: false }
    ]
  });
  assert.equal(await h.run(), false);
  assert.equal(h.diag.cacheReady, false);
  assert.match(h.status.textContent, /1\/2 ファイル認識・不足あり/);
  assert.equal(JSON.stringify(h.logs.at(-1).details), JSON.stringify({
    allCached: false, cached: 1, total: 2, missingFiles: ["onnx/model_q4.onnx"]
  }));
});

test("cache check records API failures and rethrows them to the caller", async () => {
  const h = makeCacheCheckHarness(null, new Error("cache API unavailable"));
  await assert.rejects(() => h.run(), /cache API unavailable/);
  assert.equal(h.diag.cacheReady, false);
  assert.equal(h.logs.at(-1).name, "model_cache_check_failed");
  assert.equal(h.logs.at(-1).details.error, "cache API unavailable");
});

test("storage estimate is displayed locally and only numeric capacity metadata is logged", () => {
  assert.match(html, /id="storageEstimate"/);
  assert.match(html, /id="checkStorage"/);
  assert.match(source, /navigator\.storage\?\.estimate/);
  assert.match(source, /storage_estimate:\['usageBytes','quotaBytes','remainingBytes'\]/);
  assert.doesNotMatch(source, /storage_estimate:\[[^\]]*(?:user|prompt|answer|content|text)[^\]]*\]/);
});


test("diagnostic history and all diagnostic event listeners are gated by installed-PWA identity", () => {
  const start = source.indexOf("async function boot()");
  const end = source.indexOf("document.querySelectorAll('nav button')", start);
  const listenerStart = source.indexOf("function installAppListeners()");
  const listenerEnd = source.indexOf("\n}\nboot();", listenerStart);
  assert.ok(start >= 0 && end > start && listenerStart >= 0 && listenerEnd > listenerStart);
  const boot = source.slice(start, end);
  const listeners = source.slice(listenerStart, listenerEnd);
  assert.ok(boot.indexOf("if(!appOK())") < boot.indexOf("restoreDiagnosticHistory()"));
  assert.ok(boot.indexOf("if(!appOK())") < boot.indexOf("installAppListeners()"));
  assert.ok(boot.indexOf("restoreDiagnosticHistory()") < boot.indexOf("diagnostic('page_open'"));
  assert.match(listeners, /document\.addEventListener\('visibilitychange'/);
  assert.match(listeners, /window\.addEventListener\('pagehide'/);
  assert.match(listeners, /window\.addEventListener\('error'/);
  assert.match(listeners, /window\.addEventListener\('unhandledrejection'/);
  assert.ok(source.indexOf("window.addEventListener('pagehide'") > listenerStart);
  assert.ok(source.indexOf("window.addEventListener('pagehide'") < listenerEnd);
  assert.doesNotMatch(source.slice(0, listenerStart), /window\.addEventListener\('(pagehide|error|unhandledrejection)'/);
});
