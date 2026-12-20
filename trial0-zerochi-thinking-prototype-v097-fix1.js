
import { readZerochiDataReadOnly } from './trial0-zerochi-memory-reader-v097.js';
import { createZerochiModelAdapter } from './trial0-zerochi-model-adapter-v097.js';
import { buildBaselineMessages, buildThinkingPlan, buildThinkingMessages, inspectAnswer } from './trial0-zerochi-thinking-engine-v097.js';

'use strict';
const APP_MARKER='trial0-v083-canonical-pwa';
const EXPECTED_ID='e17e70bd-f0e6-4439-9168-ac6573c1c855';
const EXPECTED_ORIGIN='https://yakyouoranami723-cmd.github.io';
const EXPECTED_ROOT='/trial0-device-probe/';
const $=id=>document.getElementById(id);
const adapter=createZerochiModelAdapter();
let vault={available:false,memories:[],turns:[],identity:null};
let busy=false;
let comparisonUsed=false;
let diagnostics={version:'v0.9.7-thinking-engine-prototype',testedAt:new Date().toISOString(),status:'not_started',readOnly:true,modelDownloadAttempted:false};

function isStandalone(){return navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;}
function readMarker(){try{return JSON.parse(localStorage.getItem(APP_MARKER)||'null');}catch{return null;}}
function isCanonicalPwa(){const marker=readMarker();return location.origin===EXPECTED_ORIGIN&&location.pathname.startsWith(EXPECTED_ROOT)&&isStandalone()&&marker?.id===EXPECTED_ID&&marker?.version==='v0.8.3-pwa-model-cache-only';}
function setText(id,value){$(id).textContent=String(value);}
function setBusy(value){busy=value;refreshButtons();}
function refreshButtons(){
 $('loadBtn').disabled=busy||!isCanonicalPwa()||adapter.status.loaded||!vault.available||comparisonUsed;
 $('releaseBtn').disabled=busy||!adapter.status.loaded;
 $('compareBtn').disabled=busy||!adapter.status.loaded||!vault.available||comparisonUsed;
 $('copyBtn').disabled=!diagnostics||diagnostics.status==='not_started';
}
function renderMemories(){
 const root=$('memoryPreview');root.replaceChildren();
 if(!vault.available){root.textContent=vault.reason||'\u65e2\u5b58\u306e\u8a18\u61b6\u3092\u8aad\u307f\u53d6\u308c\u307e\u305b\u3093\u3002';return;}
 if(!vault.memories.length){root.textContent='\u6709\u52b9\u306a\u624b\u52d5\u767b\u9332\u8a18\u61b6\u306f0\u4ef6\u3067\u3059\u3002';return;}
 const note=document.createElement('div');note.textContent=`\u8aad\u307f\u53d6\u308a\u5c02\u7528\u3067 ${vault.memories.length} \u4ef6\u3092\u78ba\u8a8d\u3002\u5185\u5bb9\u306f\u3053\u306e\u7aef\u672b\u5185\u3067\u306e\u307f\u53c2\u7167\u3057\u307e\u3059\u3002`;root.append(note);
 for(const memory of vault.memories.slice(0,6)){
  const card=document.createElement('div');card.className='memory';
  const title=document.createElement('strong');title.textContent=memory.title;
  const value=document.createElement('div');value.className='small';value.textContent=memory.value;
  card.append(title,value);root.append(card);
 }
 if(vault.memories.length>6){const rest=document.createElement('div');rest.className='small';rest.textContent=`\u307b\u304b ${vault.memories.length-6} \u4ef6`;root.append(rest);}
}
async function boot(){
 const verified=isCanonicalPwa();
 setText('gateStatus',verified?'\u4e00\u81f4':'\u4e0d\u4e00\u81f4');
 if(!verified){setText('gateMessage','\u3053\u306e\u30da\u30fc\u30b8\u306f\u65e2\u5b58\u306eTrial Zero\u30db\u30fc\u30e0\u753b\u9762\u30a2\u30d7\u30ea\u304b\u3089\u958b\u304f\u5fc5\u8981\u304c\u3042\u308a\u307e\u3059\u3002\u5225\u306e\u30d6\u30e9\u30a6\u30b6\u3084\u5225\u30a2\u30d7\u30ea\u3067\u306f\u500b\u4f53\u30c7\u30fc\u30bf\u3092\u8aad\u307f\u307e\u305b\u3093\u3002');refreshButtons();return;}
 setText('gateMessage','\u65e2\u5b58\u306e\u500b\u4f53\u3092\u78ba\u8a8d\u3057\u307e\u3057\u305f\u3002\u65e2\u5b58\u30c7\u30fc\u30bf\u306f\u8aad\u307f\u53d6\u308a\u5c02\u7528\u3067\u53c2\u7167\u3057\u307e\u3059\u3002');
 try{
  vault=await readZerochiDataReadOnly();
  setText('identityStatus',vault.identity?`${vault.identity.name} \u00b7 ${vault.identity.id.slice(0,8)}`:'\u500b\u4f53\u540d\u306e\u53d6\u5f97\u306a\u3057');
  setText('memoryStatus',vault.available?`${vault.memories.length}\u4ef6\uff08\u8aad\u307f\u53d6\u308a\u5c02\u7528\uff09`:'\u8aad\u307f\u53d6\u308a\u4e0d\u53ef');
  setText('historyStatus',vault.available?`${vault.turns.length}\u4ef6\uff08\u76f4\u8fd1\u306eAI\u4f1a\u8a71\uff09`:'\u8aad\u307f\u53d6\u308a\u4e0d\u53ef');
  if(vault.available){setText('modelStatus','\u8a18\u61b6\u8aad\u8fbcOK\u3002\u65e2\u5b58\u30e2\u30c7\u30eb\u30ad\u30e3\u30c3\u30b7\u30e5\u306e\u78ba\u8a8d\u304c\u3067\u304d\u307e\u3059\u3002');}
  else{setText('modelStatus',`\u8a18\u61b6\u3092\u8aad\u307f\u53d6\u308c\u307e\u305b\u3093\uff1a${vault.reason}`);}
  renderMemories();
 }catch(error){vault={available:false,memories:[],turns:[],identity:null,reason:String(error?.message||error)};setText('memoryStatus','\u8aad\u307f\u53d6\u308a\u5931\u6557');setText('historyStatus','\u672a\u78ba\u8a8d');renderMemories();}
 refreshButtons();
}

$('loadBtn').addEventListener('click',async()=>{
 if(busy||!isCanonicalPwa())return;
 setBusy(true);setText('modelStatus','\u65e2\u5b58\u30e2\u30c7\u30eb\u30ad\u30e3\u30c3\u30b7\u30e5\u3092\u78ba\u8a8d\u4e2d\u2026');
 try{
  const result=await adapter.load();
  diagnostics={...diagnostics,status:'model_ready',testedAt:new Date().toISOString(),cache:result.cache,modelDownloadAttempted:adapter.status.modelDownloadAttempted,loadDurationMs:result.loadDurationMs,modelProfile:adapter.profile.model,provider:adapter.profile.device,dtype:adapter.profile.dtype};
  setText('modelStatus',`\u8d77\u52d5\u6210\u529f\uff1a\u30ad\u30e3\u30c3\u30b7\u30e5 ${result.cache.cachedCount}/${result.cache.totalFiles} \u00b7 ${result.loadDurationMs}ms \u00b7 \u30e2\u30c7\u30eb\u518d\u53d6\u5f97\u306a\u3057`);
  setText('progress','\u6bd4\u8f03\u3059\u308b\u8cea\u554f\u3092\u5165\u529b\u3057\u3066\u5b9f\u884c\u3067\u304d\u307e\u3059\u30021\u56de\u306e\u8d77\u52d5\u3067\u6bd4\u8f03\u306f1\u7d44\u3060\u3051\u3067\u3059\u3002');
 }catch(error){diagnostics={...diagnostics,status:'model_load_failed',testedAt:new Date().toISOString(),modelDownloadAttempted:adapter.status.modelDownloadAttempted,error:String(error?.message||error).slice(0,250),cache:adapter.status.cache};setText('modelStatus',`\u8d77\u52d5\u3067\u304d\u307e\u305b\u3093\uff1a${error?.message||error}`);}
 finally{setBusy(false);refreshButtons();}
});

$('compareBtn').addEventListener('click',async()=>{
 const question=$('question').value.trim();
 if(busy||comparisonUsed||!question||!adapter.status.loaded||!vault.available)return;
 comparisonUsed=true;
 setBusy(true);setText('progress','\u8cea\u554f\u3092\u5206\u985e\u3057\u3001\u5f93\u6765\u65b9\u5f0f\u306e\u56de\u7b54\u3092\u751f\u6210\u4e2d\u2026');
 $('baselineOutput').textContent='\u751f\u6210\u4e2d\u2026';$('thinkingOutput').textContent='\u5f85\u6a5f\u4e2d\u2026';
 const plan=buildThinkingPlan(question,vault.memories);
 const baselineMessages=buildBaselineMessages({question,memories:vault.memories,history:vault.turns});
 const thinkingMessages=buildThinkingMessages({question,history:vault.turns,plan});
 const started=performance.now();
 let baseline=null,thinking=null;
 try{
  baseline=await adapter.generate(baselineMessages);
  $('baselineOutput').textContent=baseline.answer||'\uff08\u7a7a\u306e\u56de\u7b54\uff09';
  const baselineQuality=inspectAnswer(baseline.answer);
  setText('baselineQuality',baselineQuality.warnings.length?`\u8981\u78ba\u8a8d\uff1a${baselineQuality.warnings.join(' / ')}`:`\u6587\u5b57\u6570 ${baselineQuality.answerLength} \u00b7 \u57fa\u672c\u691c\u67fb\u3067\u8b66\u544a\u306a\u3057\uff08\u65e5\u672c\u8a9e\u306e\u81ea\u7136\u3055\u306f\u672a\u5224\u5b9a\uff09`);
  if(!baseline.answer)throw new Error('\u5f93\u6765\u65b9\u5f0f\u306e\u56de\u7b54\u304c\u7a7a\u3067\u3057\u305f\u3002\u8ca0\u8377\u3092\u907f\u3051\u308b\u305f\u30812\u56de\u76ee\u306f\u5b9f\u884c\u3057\u307e\u305b\u3093\u3002');
  setText('progress','\u5f93\u6765\u65b9\u5f0f\u304c\u5b8c\u4e86\u3002\u601d\u8003\u30a8\u30f3\u30b8\u30f3\u65b9\u5f0f\u3092\u751f\u6210\u4e2d\u2026');$('thinkingOutput').textContent='\u751f\u6210\u4e2d\u2026';
  thinking=await adapter.generate(thinkingMessages);
  $('thinkingOutput').textContent=thinking.answer||'\uff08\u7a7a\u306e\u56de\u7b54\uff09';
  const thinkingQuality=inspectAnswer(thinking.answer);
  setText('thinkingQuality',thinkingQuality.warnings.length?`\u8981\u78ba\u8a8d\uff1a${thinkingQuality.warnings.join(' / ')}`:`\u6587\u5b57\u6570 ${thinkingQuality.answerLength} \u00b7 \u57fa\u672c\u691c\u67fb\u3067\u8b66\u544a\u306a\u3057\uff08\u65e5\u672c\u8a9e\u306e\u81ea\u7136\u3055\u306f\u672a\u5224\u5b9a\uff09`);
  setText('intentStatus',plan.intent.label);
  setText('methodStatus',plan.method);
  setText('selectedMemoryStatus',`${plan.memoryCount}\u4ef6`);
  const memoryRoot=$('selectedMemories');memoryRoot.replaceChildren();
  if(!plan.selectedMemories.length){memoryRoot.textContent='\u4eca\u56de\u53c2\u7167\u3057\u305f\u8a18\u61b6\u306f\u3042\u308a\u307e\u305b\u3093\u3002';}
  else for(const memory of plan.selectedMemories){const row=document.createElement('div');row.className='memory';const title=document.createElement('strong');title.textContent=memory.title;const value=document.createElement('div');value.className='small';value.textContent=memory.value;row.append(title,value);memoryRoot.append(row);}
  diagnostics={
   version:'v0.9.7-thinking-engine-prototype',testedAt:new Date().toISOString(),status:'comparison_completed',readOnly:true,
   modelProfile:adapter.profile.model,provider:adapter.profile.device,dtype:adapter.profile.dtype,
   modelDownloadAttempted:adapter.status.modelDownloadAttempted,cache:adapter.status.cache,
   totalElapsedMs:Math.round(performance.now()-started),
   intent:plan.intent.id,selectedMemoryCount:plan.memoryCount,historyPairsIncluded:Math.min(1,vault.turns.length),
   baseline:{elapsedMs:baseline.elapsedMs,answerLength:baselineQuality.answerLength,japaneseCharacterCount:baselineQuality.japaneseCharacterCount,japaneseCharacterRatio:baselineQuality.japaneseCharacterRatio,warningCount:baselineQuality.warnings.length},
   thinking:{elapsedMs:thinking.elapsedMs,answerLength:thinkingQuality.answerLength,japaneseCharacterCount:thinkingQuality.japaneseCharacterCount,japaneseCharacterRatio:thinkingQuality.japaneseCharacterRatio,warningCount:thinkingQuality.warnings.length},
   generationCalls:adapter.status.generations,maxGenerations:adapter.profile.maxGenerationsPerLoad,
   privacy:{questionStored:false,answerStored:false,memoryWritten:false,existingVaultModified:false}
  };
  setText('progress','\u6bd4\u8f03\u5b8c\u4e86\u3002AI\u30e2\u30c7\u30eb\u306f\u81ea\u52d5\u89e3\u653e\u3055\u308c\u307e\u3059\u3002');
 }catch(err){const error=String(err?.message||err).slice(0,250);diagnostics={...diagnostics,version:'v0.9.7-thinking-engine-prototype',testedAt:new Date().toISOString(),status:'comparison_incomplete',readOnly:true,error,generationCalls:adapter.status.generations,modelDownloadAttempted:adapter.status.modelDownloadAttempted};setText('progress',`\u6bd4\u8f03\u304c\u9014\u4e2d\u3067\u6b62\u307e\u308a\u307e\u3057\u305f\uff1a${error}\u3002\u81ea\u52d5\u518d\u8a66\u884c\u306f\u3057\u307e\u305b\u3093\u3002`);}
 finally{
  try{await adapter.release();}catch(releaseError){diagnostics.releaseError=String(releaseError?.message||releaseError).slice(0,200);}
  setText('modelStatus','AI\u3092\u89e3\u653e\u3057\u307e\u3057\u305f\u3002\u6b21\u306e\u6bd4\u8f03\u306f\u518d\u8d77\u52d5\u3057\u3066\u304b\u3089\u5b9f\u884c\u3067\u304d\u307e\u3059\u3002');
  setBusy(false);refreshButtons();
  $('copyBtn').disabled=false;$('diagnostics').textContent=JSON.stringify(diagnostics,null,2);
 }
});

$('releaseBtn').addEventListener('click',async()=>{if(busy)return;setBusy(true);try{await adapter.release();setText('modelStatus','AI\u3092\u89e3\u653e\u3057\u307e\u3057\u307e\u3057\u305f\u3002');}catch(error){setText('modelStatus',`\u89e3\u653e\u6642\u306e\u6ce8\u610f\uff1a${error?.message||error}`);}finally{setBusy(false);refreshButtons();}});
$('copyBtn').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(JSON.stringify(diagnostics,null,2));setText('progress','\u8a3a\u65adJSON\u3092\u30b3\u30d4\u30fc\u3057\u307e\u3057\u305f\u3002');}catch{setText('progress','\u30b3\u30d4\u30fc\u306b\u5931\u6557\u3057\u307e\u3057\u305f\u3002\u4e0b\u306eJSON\u3092\u9577\u62bc\u3057\u3057\u3066\u30b3\u30d4\u30fc\u3057\u3066\u304f\u3060\u3055\u3044\u3002');}});

boot().catch(error=>{
 const detail=String(error?.message||error||'unknown').slice(0,220);
 setText('gateStatus','起動エラー');
 setText('gateMessage',`試作プログラムの起動中にエラーが発生しました：${detail}`);
 setText('modelStatus','エラーが解消するまでAIは起動できません。');
 refreshButtons();
});
