import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
const root=new URL("../release-candidate/",import.meta.url);
const page=readFileSync(new URL("trial0-browser-capability-probe-v03.html",new URL("../",import.meta.url)),"utf8");
const index=readFileSync(new URL("index.html",root),"utf8");
const installedPwa=readFileSync(new URL("../trial0-pwa-model-install-v083.html",import.meta.url),"utf8");
const sw=readFileSync(new URL("sw.js",root),"utf8");
const manifest=JSON.parse(readFileSync(new URL("manifest.webmanifest",root),"utf8"));
const marker="<script>",start=page.indexOf(marker)+marker.length,end=page.indexOf("</script>",start);
assert.ok(start>=marker.length&&end>start);
const source=page.slice(start,end);
test("device capability page script parses",()=>assert.doesNotThrow(()=>new Script(source)));
test("existing PWA home provides one clearly marked current action",()=>{
 assert.match(index,/今回の作業：端末実行環境の確認/);
 assert.match(index,/trial0-browser-capability-probe-v03\.html/);
 assert.match(index,/いつものホーム画面にある既存Trial Zeroアプリ/);
 assert.match(index,/新しいアプリの追加・再インストールは不要/);
});
test("historical experiments are retained but not presented as current steps",()=>{
 assert.match(index,/<summary>過去のモデル・ランタイム実験/);
 assert.match(index,/<summary>旧Phase 0診断 v0\.1/);
 assert.match(index,/trial0-zerochi-core-v091\.html/);
});
test("Service Worker v14 precaches the new page and preserves old caches",()=>{
 assert.match(sw,/trial0-phase0-shell-v14/);
 assert.match(sw,/trial0-browser-capability-probe-v03\.html/);
 assert.match(sw,/Keep prior shell caches as rollback copies/);
 assert.doesNotMatch(sw,/caches\.delete\(/);
});
test("PWA identity and installation scope are unchanged",()=>{
 assert.equal(manifest.id,"./");
 assert.equal(manifest.start_url,"./");
 assert.equal(manifest.scope,"./");
 assert.equal(manifest.display,"standalone");
});
test("diagnostic performs no model fetch, inference, or storage writes",()=>{
 for(const token of ["fetch(","indexedDB.open","indexedDB.deleteDatabase","navigator.storage.getDirectory(","navigator.storage.persist(","caches.open","caches.delete","serviceWorker.register","localStorage.setItem","sessionStorage.setItem"])assert.ok(!source.includes(token),token);
 assert.match(source,/writesPerformed:false/);
 assert.match(source,/modelDownloaded:false/);
 assert.match(source,/inferenceExecuted:false/);
 assert.match(source,/existingAppDataAccessed:false/);
});
test("WebGPU device is released and no compute/model workload is used",()=>{
 assert.match(source,/navigator\.gpu\.requestAdapter/);
 assert.match(source,/device\.destroy\(\)/);
 assert.doesNotMatch(source,/createComputePipeline|dispatchWorkgroups/);
});

test("actual installed v0.8.3 page exposes same-PWA navigation to the new diagnostic",()=>{
 assert.match(installedPwa,/今後も同じPWAから開くための案内/);
 assert.match(installedPwa,/id="nextFile"/);
 assert.match(installedPwa,/id="navigate"/);
 assert.match(installedPwa,/trial0-\[a-z0-9-\]\+\\\.html/);
 assert.match(installedPwa,/location\.assign\(ORIGIN\+ROOT\+file\)/);
 assert.match(installedPwa,/ROOT='\/trial0-device-probe\//);
 assert.match(sw,/trial0-browser-capability-probe-v03\.html/);
});

test("current v0.8.3 standalone entry is not itself the SW registration page",()=>{
 assert.match(installedPwa,/<meta name="apple-mobile-web-app-capable" content="yes">/);
 assert.doesNotMatch(installedPwa,/<link[^>]+rel="manifest"/);
 assert.doesNotMatch(installedPwa,/navigator\.serviceWorker\.register/);
 assert.match(index,/navigator\.serviceWorker\.register\('\.\/sw\.js'\)/);
});
