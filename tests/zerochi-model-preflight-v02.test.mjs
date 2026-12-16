import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
const html=readFileSync(new URL("../trial0-model-preflight-v02.html",import.meta.url),"utf8");
const marker="<script>",start=html.indexOf(marker)+marker.length,end=html.indexOf("</script>",start);
assert.ok(start>=marker.length&&end>start);
const source=html.slice(start,end);
test("model preflight v0.2 script parses",()=>assert.doesNotThrow(()=>new Script(source)));
test("WBD exact immutable manifest and runtime pin are recorded",()=>{
 assert.match(html,/639,447,552 bytes/);
 assert.match(source,/modelBytes:639447552/);
 assert.match(source,/725cc859343759f1e7b6dcf041c13d0371278638/);
 assert.match(source,/334dd6b449006215d73f6597d35143a486aac088/);
});
test("model size is not confused with complete download size",()=>{
 assert.match(html,/ランタイム総取得量/);
 assert.match(source,/runtimeTotalBytes:null/);
 assert.match(source,/combinedTotalBytes:null/);
});
test("no model download or existing Trial Zero storage mutation",()=>{
 for(const s of ["fetch(","indexedDB.open","caches.delete","serviceWorker.register","navigator.storage.getDirectory","navigator.storage.persist"])assert.ok(!source.includes(s),s);
 assert.match(source,/existingModelCacheTouched:false/);
 assert.match(source,/indexedDBTouched:false/);
 assert.match(source,/opfsWritten:false/);
 assert.match(source,/explicitUserDownloadApproval:false/);
});
test("WBD sampling guidance is not greedy decoding",()=>{
 assert.match(html,/temperature 0\.7/);
 assert.match(html,/top_p 0\.8/);
 assert.match(html,/repeat_penalty 1\.05/);
});

// Full research-branch regression workflow also validates this isolated preflight test.
