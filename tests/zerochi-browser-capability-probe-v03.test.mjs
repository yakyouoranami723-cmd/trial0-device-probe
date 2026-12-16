import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
const html=readFileSync(new URL("../trial0-browser-capability-probe-v03.html",import.meta.url),"utf8");
const open="<script>",start=html.indexOf(open)+open.length,end=html.indexOf("</script>",start);
assert.ok(start>=open.length&&end>start,"inline script exists");
const source=html.slice(start,end);
test("v0.3 probe script parses",()=>assert.doesNotThrow(()=>new Script(source)));
test("probe checks general browser inference capabilities",()=>{
 for(const token of ["webAssembly","wasmSIMD","wasmExceptionHandling","wasmJSPI","wasmRelaxedSIMD","wasmMultithreading","webGPUAPI","opfsAPI","storageEstimateAPI","serviceWorkerController"])assert.ok(source.includes(token),token);
});
test("probe has no model/runtime fetch, inference, or persistent writes",()=>{
 for(const token of ["fetch(","indexedDB.open","indexedDB.deleteDatabase","navigator.storage.getDirectory(","navigator.storage.persist(","caches.open","caches.delete","serviceWorker.register","localStorage.setItem","sessionStorage.setItem"])assert.ok(!source.includes(token),token);
 assert.match(source,/writesPerformed:false/);
 assert.match(source,/modelDownloaded:false/);
 assert.match(source,/inferenceExecuted:false/);
 assert.match(source,/existingAppDataAccessed:false/);
});
test("WebGPU device is released and not used for a model",()=>{
 assert.match(source,/navigator\.gpu\.requestAdapter/);
 assert.match(source,/device\.destroy\(\)/);
 assert.doesNotMatch(source,/createComputePipeline|dispatchWorkgroups/);
});
test("storage access is read-only estimate and privacy fields omit personal data",()=>{
 assert.match(source,/navigator\.storage\.estimate\(\)/);
 for(const token of ["personId","identityId","conversationText","memoryText","passphrase"])assert.ok(!source.includes(token),token);
});
test("page is explicitly intended for the existing app and has a return link",()=>{
 assert.match(html,/既存PWA/);
 assert.match(html,/href="\.\/"/);
 assert.match(html,/JSON/);
});
