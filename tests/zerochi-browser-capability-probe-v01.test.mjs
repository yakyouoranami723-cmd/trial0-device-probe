import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
const html=readFileSync(new URL("../trial0-browser-capability-probe-v01.html",import.meta.url),"utf8");
const marker="<script>", start=html.indexOf(marker)+marker.length, end=html.indexOf("</script>",start);
assert.ok(start>=marker.length && end>start);
const source=html.slice(start,end);
test("browser capability probe script parses",()=>assert.doesNotThrow(()=>new Script(source)));
test("probe is read-only and does not load a model",()=>{
 for(const s of ["モデルはダウンロードしません","IndexedDB作成","OPFSへの書き込み","Service Worker登録"]) assert.ok(html.includes(s));
 for(const s of ["indexedDB.open","caches.delete","serviceWorker.register","fetch(","localStorage.setItem","navigator.storage.getDirectory()"]) assert.ok(!source.includes(s),s);
});
test("probe checks browser runtime capabilities",()=>{
 for(const s of ["wasmSIMD","wasmJSPI","sharedArrayBuffer","crossOriginIsolated","opfsAPI","webGPU","hardwareConcurrency","storageEstimate"]) assert.ok(source.includes(s),s);
});
test("report contains no user content or identity data",()=>{
 assert.ok(!source.includes("personId"));
 assert.ok(!source.includes("conversation"));
 assert.ok(source.includes("JSON.stringify(facts,null,2)"));
});
