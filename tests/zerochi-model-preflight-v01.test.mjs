import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";

const html=readFileSync(new URL("../trial0-model-preflight-v01.html",import.meta.url),"utf8");
const marker='<script>';
const start=html.indexOf(marker)+marker.length;
const end=html.indexOf("</script>",start);
assert.ok(start>=marker.length && end>start,"inline script exists");
const source=html.slice(start,end);

test("preflight prototype JavaScript parses",()=>assert.doesNotThrow(()=>new Script(source)));
test("prototype is clearly read-only and not a model download page",()=>{
 assert.match(html,/ダウンロード禁止・未実行/);
 assert.match(source,/downloaded:false/);
 assert.match(source,/cache_written:false/);
 assert.match(source,/existing_cache_touched:false/);
 assert.match(source,/indexeddb_touched:false/);
 assert.match(source,/production_connected:false/);
});
test("all three candidate identities are present",()=>{
 assert.match(html,/Qwen3-0\.6B_WBD/);
 assert.match(html,/Qwen3-0\.6B ONNX/);
 assert.match(html,/Qwen2\.5-0\.5B-Instruct ONNX/);
 assert.match(source,/wbd:/);
 assert.match(source,/qwen3:/);
 assert.match(source,/qwen25:/);
});
test("model weight sizes are not misrepresented as total download sizes",()=>{
 assert.match(html,/総取得量・必要ファイル一覧：未確認/);
 assert.match(source,/required_total_bytes:null/);
 assert.match(source,/総容量/);
});
test("existing Trial Zero identity and storage are not referenced for mutation",()=>{
 assert.doesNotMatch(source,/indexedDB\.open|caches\.delete|localStorage\.setItem|serviceWorker\.register|fetch\(/);
 assert.doesNotMatch(html,/trial0-zerochi-core-v090|trial0-smollm135-v060/);
});
test("candidate selection updates report without triggering downloads",()=>{
 assert.match(source,/addEventListener\('change',render\)/);
 assert.match(source,/copyReport/);
 assert.match(source,/navigator\.clipboard\.writeText/);
 assert.doesNotMatch(source,/location\.href\s*=|window\.open\(|\.click\(\).*download/);
});
