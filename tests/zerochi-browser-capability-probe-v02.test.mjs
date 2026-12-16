import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
const html=readFileSync(new URL("../trial0-browser-capability-probe-v02.html",import.meta.url),"utf8");
const marker="<script>",start=html.indexOf(marker)+marker.length,end=html.indexOf("</script>",start);
assert.ok(start>=marker.length&&end>start);
const source=html.slice(start,end);
test("probe script parses",()=>assert.doesNotThrow(()=>new Script(source)));
test("probe contains exact wllama runtime feature checks",()=>{
 for(const s of ["wasmSIMD","wasmExceptions","wasmJSPI","wasmRelaxedSIMD","wasmMultiThread","wllamaDefaultWasmLikely","wllamaCompatWasmLikely"])assert.ok(source.includes(s),s);
});
test("probe is read-only and does not load model/runtime or touch existing storage",()=>{
 for(const s of ["indexedDB.open","caches.delete","serviceWorker.register","fetch(","localStorage.setItem","navigator.storage.getDirectory()","navigator.storage.persist("])assert.ok(!source.includes(s),s);
 assert.match(html,/モデルはダウンロードしません/);
 assert.match(html,/OPFSへの書き込み/);
});
test("probe only reads storage estimate and copies diagnostics on explicit click",()=>{
 assert.match(source,/navigator\.storage\.estimate\(\)/);
 assert.match(source,/navigator\.clipboard\.writeText/);
 assert.match(source,/addEventListener\('click'/);
});
test("diagnostics omit chat content and personal identifiers",()=>{
 for(const s of ["personId","conversationText","assistantOutput","messageBody"])assert.ok(!source.includes(s),s);
});
