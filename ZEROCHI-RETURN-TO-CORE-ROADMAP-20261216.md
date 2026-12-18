# Trial Zero return-to-core work record
Date: 2026-12-16 JST
Status: device handoff prepared; no model download, no production data change.
Branch used for staging: `work/zerochi-model-preflight-20261216`
Published site branch reviewed: `trial0-v0.2.1-diagnostics`

## Source-based purpose reset
Reviewed the user's project documents:
- `ライメイとゼロち_統合開発説明書.md` (2026-11-18/19), especially §5–§8.
- `Raimei_Research_Before_Prototype_Procedure_v1.0_20261205.md`.
- `Raimei_Document_Sync_Rule_v1_20261203.md`.
- `00_統合研究開発白書_20261122.md`.
- Current Pages `index.html`, `sw.js`, `manifest.webmanifest`.
- Core v0.9.1 implementation audit, backup/restore test files, and v0.9.2-v0.9.6 device logs.
- User's v0.9.3-v0.9.6 device diagnostics and correction history.

Confirmed from project source:
- Trial Zero is an individual AI companion/test subject with independent ID, persona, settings, conversation history, long-term memory, permissions, audit and recovery. It is not just a model-on-iPhone demo.
- The first user-facing MVP is an independent PWA on iPhone 16, developed from Chromebook; local/offline operation is a target, not yet proven.
- Model weights are not the individual. The model is replaceable; individual data must persist independently.
- Long-term memory, recent history, full logs, and retrieved knowledge are separate information classes.
- It can observe permitted Light/Oto interactions and propose append-only shared knowledge; must not directly edit/delete existing Light/Oto memory.
- Body Perception C is predict → act → observe actual movement/state → compare → adjust; the current body hooks do not yet constitute persistent autonomous learning.
- Autonomous self-improvement/OD, monitoring and Light/Oto links are later-stage goals, not completed current features.
- The user's 2026-12-05 working rule explicitly requires research → inspect actual source material → hypothesis/acceptance criteria → small prototype → independent test → review/documentation. File count/version bumps alone are not progress.

## Corrected interpretation of recent drift
- The recent work over-focused on tiny model tuning and then wllama/Qwen model selection before current PWA navigation and device capability were reliably established.
- The v0.9.2-v0.9.6 results show the SmolLM2 path can execute short generations but is not suitable for normal Japanese dialogue. They do not determine the final architecture.
- wllama/Qwen3-WBD remains a research candidate only. It is not a selected production model and must not define the project. No more model downloads or inference changes until the existing app/core baseline and real device constraints are checked.
- The earlier jsDelivr link was a static file CDN path. In the user's app/browser it displayed HTML source as text instead of rendering a webpage. This was a distribution mistake; the device test must be delivered as a normal GitHub Pages page through the existing PWA navigation.
- The previous diagnostic page v0.2 was still framed around wllama-specific features. It is retained as research history only, not the user's next step.

## Immediate recovery task
A new generic, read-only v0.3 browser capability page has been prepared. It checks:
- secure context, iOS standalone/PWA state and current Service Worker controller;
- WASM, SIMD, exception handling, JSPI and relaxed SIMD;
- Worker, SharedArrayBuffer, cross-origin isolation and WASM multithreading;
- OPFS API presence and read-only storage estimate;
- WebGPU API plus actual Adapter/Device acquisition followed by Device.destroy().
It does not perform model inference, fetch model/runtime files, create or write IndexedDB/OPFS/Cache Storage data, request persistent storage, register/update Service Worker, or access personal app data.

## Published recovery release
- Candidate file: `trial0-browser-capability-probe-v03.html`.
- Test: `tests/zerochi-browser-capability-probe-v03.test.mjs`.
- Published Pages branch: `trial0-v0.2.1-diagnostics`.
- Published commit: `a052da7a12aada26082c33532e0a01a6aa0bce58`.
- Pages deployment run `49723166016`: SUCCESS. The build, artifact upload and deployment jobs all completed successfully.
- Published route: `https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-browser-capability-probe-v03.html`.
- The Pages root `index.html` has a top-level current action and collapses old experiments, but this is NOT the screen the user identified as the installed Zerochi PWA. The user's actual current app entry is `trial0-pwa-model-install-v083.html`; do not treat the root index card as visible inside v0.8.3.
- Service Worker shell cache version is v14; prior shell caches remain. Only the new static page is added to shell precache.
- Manifest `id`, `start_url`, `scope`, `display` blob remains identical (`28895fa519965bffd840bceee19abd5f1d58b6e3`).
- New page and home entry were deployed atomically. The route is an HTML page under the existing Pages origin/scope, not a raw-file CDN response. The browser rendering still needs the user's real device confirmation.
- Full research-branch regression suite run `49722989082`: SUCCESS (`node --test tests/*.test.mjs`).

## Test and deployment boundaries
- The v0.3 probe's standalone static test and the research branch full Node test suite pass in GitHub Actions.
- These tests do not constitute iPhone/Chromebook runtime evidence.
- Pages deployment is a separate operation; only the deployment run can confirm GitHub Pages publication.
- No model downloaded. No inference executed. No model cache, IndexedDB, encrypted Vault, backup data, individual ID, GLB, or main branch changed.
- Published branch update was done in one atomic Git commit containing only `index.html`, `sw.js`, and the new diagnostic HTML. It published the new same-origin route and added it to the v14 shell precache; it did NOT add a visible link inside the user's v0.8.3 page. The installed v0.8.3 page already has a same-PWA filename-navigation field, which is the correct path into the diagnostic.

## Corrected user-device gate — use the actual v0.8.3 PWA entry

The user confirmed the installed Zerochi PWA entry URL is:
`https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-pwa-model-install-v083.html?fresh=20261119&utm_source=chatgpt.com`

This supersedes all earlier instructions in this document that say to open the Pages root, look for a top card, or treat `index.html` as the app's visible screen.

Why the previous instruction failed:
- The previous deployment changed the Pages root `index.html`, not the visible content of the v0.8.3 page.
- Therefore no new top card should be expected inside the user's current v0.8.3 screen.
- The v0.8.3 source already contains a section titled **今後も同じPWAから開くための案内**, with an input `nextFile` and button **同じPWA内で次の診断に移動**. Its click handler allows `trial0-*.html` filenames and navigates to `ORIGIN + ROOT + file` on the same Pages project.
- The v0.3 diagnostic is present at that same origin/scope and is included in Service Worker v14's shell list.

Correct user action:
1. Open the existing Home Screen PWA at the v0.8.3 URL above; do not create another icon, reinstall, clear site data, or open a separate PWA.
2. Scroll to the bottom section **今後も同じPWAから開くための案内**.
3. Enter exactly `trial0-browser-capability-probe-v03.html` in the filename field.
4. Tap **同じPWA内で次の診断に移動**.
5. On the capability page, run **端末環境を検査する**, then copy **診断JSON** and provide it here.
6. Repeat from the Chromebook's ordinary Chrome session using the same Pages route and provide that report separately.

The diagnostic remains read-only with respect to app/personal storage: no model/runtime download, no inference, no IndexedDB/OPFS/Cache Storage writes, no local/session storage writes, no persistence request, no Service Worker registration, and no access to Core ID, Vault, history or avatar data. WebGPU capability detection may request an Adapter/Device only to determine availability and then immediately destroy the Device; it does not run a compute workload.

Do not change the v0.8.3 page, its marker, install ID, model cache, encrypted Vault, backup, IndexedDB, or GLB to solve navigation. The next development gate remains the two real-device capability reports. The PWA entrypoint correction is a documentation/test correction only; the currently published v0.3 diagnostic page and v14 deployment are unchanged.

## What happens after those reports
The sequence is:
1. Confirm whether the existing PWA/standalone context differs from ordinary browser context.
2. Decide the smallest shared runtime strategy based on actual iPhone + Chromebook capability reports.
3. Re-audit v0.9.1 Core identity, encrypted history/memory, cache gating, backup/restore and avatar boundaries against real-device usage.
4. Only then decide whether a local model, on-device OS model adapter, or separate device runtime should be tested. No architecture decision is made from model-card claims alone.
5. Validate a complete model/runtime manifest, storage headroom and rollback path before any model download.

The model is not the product. The persistent individual is the product/test subject. Keep that principle visible in every next decision.


## iPhone 16 capability result — received 2026-12-16 14:17 JST

User supplied v0.3 report; testedAt `2026-12-16T05:17:10.945Z` (UTC; 14:17:10.945 JST).

### Observed values (not inferred)
- Environment: Safari on iOS, platform iPhone, secure context true, online true, standalone true.
- `serviceWorkerController=false`.
- `hardwareConcurrency=4`; `deviceMemoryGB=null` (browser did not expose this hint).
- WASM, WASM SIMD, WASM exception handling: true.
- JSPI, Relaxed SIMD: false.
- Worker: true; SharedArrayBuffer, crossOriginIsolated, WASM multithreading: false.
- OPFS API, storage estimate API, WebGPU API: true.
- Storage estimate: usage 162,137,184 bytes (~154.6 MiB); quota 41,231,686,042 bytes (~38.4 GiB). These are origin-level storage estimates, not free disk, RAM, or GPU memory measurements.
- WebGPU: Adapter/Device creation succeeded and the Device was released. Reported feature list includes `shader-f16`; reported maxBufferSize and maxStorageBufferBindingSize are each 1 GiB, and maxComputeWorkgroupSizeX is 1024. No shader/compute/model workload ran.
- Report explicitly confirms no writes, no model download, no inference, and no access to existing app data.

### What this establishes
1. The existing iPhone home-screen context is running in standalone mode and has a working WebAssembly SIMD/exception-handling path.
2. A WASM route should initially be treated as single-threaded. Do not choose a multithread-only runtime based on this iPhone result.
3. WebGPU is a credible second runtime path to prototype because Device creation worked and `shader-f16` is exposed. It is not yet evidence that ONNX Runtime WebGPU or any particular LLM model works or performs well.
4. OPFS is only API-presence evidence. No read/write/persistence/recovery test has been run.
5. Storage quota is not memory headroom and cannot be used to claim the phone has 38.4 GiB free. The reported ~154.6 MiB usage is origin-wide and cannot be attributed to a specific model/cache from this report.
6. `serviceWorkerController=false` means this diagnostic page was not controlled by a Service Worker at test time. It does not mean Safari lacks Service Worker support.

### Source-level explanation of the Service Worker result
- Actual app page `trial0-pwa-model-install-v083.html` (blob `8d68de5d2930bfe14282360668cfcfd1ef12fa46`) has the Apple standalone meta tag, but contains no `navigator.serviceWorker.register` call and no `<link rel="manifest">`.
- The Pages root `index.html` does register `./sw.js` at lines 346–348 and also attempts registration at lines 395–396. That does not prove that a Home Screen app launched directly at the v0.8.3 page has installed/activated that registration.
- Therefore the previous assumption that deploying SW v14 would automatically make the user's existing v0.8.3 app controlled was too strong. SW v14 is deployed and lists the v0.3 page, but actual control by this installed app is not established. Keep this as a separate integration task after the Chromebook result.
- v0.8.3's model caching logic uses Cache Storage APIs directly; direct Cache Storage use does not itself require a controlling Service Worker. However, SW fetch interception and reliable offline shell control remain unconfirmed for this entrypoint.
- Do not register/update a Service Worker on the user's current page until the existing scope, identity, and rollback behavior are deliberately reviewed.

### Remaining evidence gate
Chromebook Chrome report is still pending. Do not finalize a common runtime or download/install another model until comparing the Chromebook result with this iPhone result and then reviewing the Core/backup/avatar boundary.


## iPhone GPU runtime follow-up — stable ONNX Runtime probe staged 2026-12-16

The iPhone report proves WebGPU API + Adapter/Device creation and exposes `shader-f16`, but does not prove that ONNX Runtime Web can execute a graph on this iOS Safari build.

Research found a compatibility-document discrepancy that must be resolved by an exact-device smoke test:
- ONNX Runtime Web's published browser matrix currently marks WebGPU unsupported on iOS Chrome and iOS Safari, while WebAssembly CPU is supported.
- Transformers.js' current v4 release notes specifically mention enabling WebGPU for Safari 26 and above.
- A WebGPU Device created by Safari is not sufficient evidence that a given ONNX Runtime Web build/backend works.

A new isolated probe `trial0-ort-webgpu-tiny-probe-v040.html` is staged on the research branch:
- Pins stable `onnxruntime-web@1.31.1` rather than the older `1.31.0-dev.20260914` used by the earlier probe.
- Uses the matching native WebGPU bundle and same-release Asyncify WASM artifacts; package directory confirms the exact files exist.
- Builds a tiny synthetic ONNX Relu graph in memory (2 float values, no weights or external data), requests only the WebGPU execution provider, checks output `[0,2]`, and releases the session.
- Does not download an LLM, access Hugging Face model files, Firebase, Core identity, Vault, IndexedDB, Cache Storage, OPFS, backup, avatar, or model cache. It does fetch the pinned ONNX Runtime JS/WASM runtime from jsDelivr when the user explicitly runs it; expected WASM artifact is approximately 27.42 MiB.
- It does not register/update a Service Worker or request persistent storage.

This is a backend compatibility smoke test, not a performance benchmark or model-size test. A successful result validates only this tiny ONNX graph on the tested iPhone/Safari runtime. A failure should preserve the exact failed stage and error; it does not invalidate the browser's WebGPU API support.

The new probe is not yet on the published Pages branch until the research-branch static test suite passes. It is not linked from the installed app yet. Do not ask the user to run the older development-runtime probe again.


## Probe publication — 2026-12-16

The stable ORT WebGPU tiny probe passed the research-branch Node test suite and was published as a standalone same-origin HTML page on the existing Pages branch:
`https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-ort-webgpu-tiny-probe-v040.html`

Pages branch commit: 666b8bbd85a3238f6c316e38ed6eea1041878478

Publication adds only this HTML file. It does not change `index.html`, `sw.js`, the manifest, the installed v0.8.3 page, cache keys, model caches, Core data, encrypted Vault, backup or avatar. The existing v0.8.3 filename navigation can open this page because its filename starts with `trial0-` and ends in `.html`.

The user must not run the probe until the Pages deployment reports success. When run, it downloads only the pinned ONNX Runtime 1.31.1 JS/WASM runtime assets (about 27.4 MiB WASM) and performs one tiny in-memory ONNX WebGPU inference. It does not download a language model.


## Verification and deploy status — 2026-12-16

- Research branch full test suite passed after final navigable filename: [GitHub Actions run 49746191257](https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49746191257).
- Pages deployment completed successfully: [GitHub Pages run 49746243553](https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49746243553).
- Published page content was fetched back from the Pages branch; blob SHA `b7a0df1e770a1b2a9a5b6f7665bd89c03ec68999`, 12,311 characters.
- Exact published route: `https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-ort-webgpu-tiny-probe-v040.html`.
- Browser-render verification through the assistant's web viewer is unavailable for this Pages URL. Pipeline success and GitHub source verification are confirmed; actual Safari rendering and runtime behavior remain unverified until the user opens it.

Next user action is now the only remaining gate for this smoke test. Open the existing v0.8.3 Home Screen PWA, use its existing same-PWA filename navigation field with `trial0-ort-webgpu-tiny-probe-v040.html`, and explicitly start the tiny probe. It fetches pinned ONNX Runtime 1.31.1 assets (~27.4 MiB WASM) and runs one in-memory 2-value ONNX Relu operation. It does not download any LLM model or touch Zerochi's personal data.


## Real model gate — LFM2.5-350M Q4F16 WebGPU probe staged 2026-12-16

The preceding iPhone report proves ORT WebGPU can execute a tiny synthetic ONNX graph. The next gate is a real Japanese-capable language model, not a larger synthetic matrix benchmark.

### Candidate selection
- Selected for a controlled first real-model test: `LiquidAI/LFM2.5-350M-ONNX`.
- Its model card lists Japanese among ten supported languages and 350M parameters. It is an instruction-tuned text model, but its card warns against knowledge-intensive and programming tasks; treat it as a compact on-device assistant candidate, not a complete Zerochi model.
- Q4F16 external weights are approximately 255 MiB (repository file listing); graph file is approximately 183 KiB. Tokenizer files are a few MiB.
- Model repository tree showed revision `d11593f`; probe pins this revision rather than mutable `main`.
- Transformers.js stable 4.3.2 release notes explicitly say Safari 26+ WebGPU support. This is the relevant bridge from the prior iPhone success to a practical model. Sources: https://github.com/huggingface/transformers.js/releases and https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX
- Official ONNX Runtime browser support matrix still has a conservative iOS Safari WebGPU ❌ entry. This is in tension with Transformers.js 4.3.x Safari 26+ support and this user's successful direct ORT 1.31.1 tiny-graph test. Real-model testing is therefore still necessary, not guaranteed.

### Memory-safety precaution
An open ONNX Runtime issue reports large WebAssembly/GPU memory duplication caused by ConstantFolding for tied embeddings in some larger models on iOS Safari. It records an explicit workaround:
`extra: { optimization: { disable_specified_optimizers: "ConstantFolding" } }`
The report shows this avoids the duplicate copy for tested larger models, and also reports LFM2.5-350M matching output on Mac with ConstantFolding disabled. It does not establish iPhone 16 success. Source: https://github.com/microsoft/onnxruntime/issues/33793
The new probe applies this workaround, uses Q4F16, and limits generation to 16 tokens. It remains possible that iOS Safari may terminate the page for memory pressure; the user sees a warning before pressing the explicit run button.

### Staged page
`trial0-lfm25-350m-webgpu-probe-v010.html`
- Stable ONNX Runtime Web 1.31.1 WebGPU bundle + matching Asyncify WASM.
- Transformers.js 4.3.2 for tokenizer and chat template; its browser cache is explicitly disabled.
- Q4F16 model weights from the pinned model revision; no automatic model fetch until explicit user tap.
- One short Japanese prompt; greedy diagnostic generation capped at 16 tokens.
- Records model/session load, tokenizer, first token, average token time, token count, generated text, adapter, runtime versions, and error stage.
- Releases the ONNX session in `finally`.
- Does not access Core identity, Vault, history, IndexedDB, Cache Storage, OPFS, Firebase, backup, avatar, or existing model cache. Safari's own ordinary HTTP cache behavior is outside page-level control.
- Does not modify installed v0.8.3, Service Worker, manifest, existing model cache or personal data.

Research-branch static test suite passed: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49758067297

The test is a runtime feasibility gate only. A successful load and 16-token run does not select LFM2.5 as Zerochi's final model. Japanese response quality, multi-turn stability, memory use over longer sessions, offline persistence, and cold-start behavior remain later gates.


### Publication and test confirmation — 2026-12-16

- Final static suite including `tests/zerochi-lfm25-350m-webgpu-probe-v010.test.mjs` passed: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49758098701
- The probe was published to the existing Pages branch without modifying the installed app, Service Worker, manifest, existing model cache or personal data.
- Pages deployment completed successfully: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49758190502
- Published file verified from Pages branch: blob SHA `878369a10dc4695032bfc80d4e4a8933c13bbd16`, 14,954 characters.
- Exact same-PWA route: `trial0-lfm25-350m-webgpu-probe-v010.html`.
- Actual iPhone model load and generation are not yet tested. The next user step is explicit navigation and a deliberate start after reading the 255 MiB warning. Do not assume the model has been downloaded or cached.


### First real-model iPhone attempt — 2026-12-18

The user ran the v0.1.0 LFM2.5 probe on iPhone Safari 26.6. Tokenizer loading completed in 1.16 seconds and ONNX Runtime WebGPU session creation completed in 31.13 seconds. The session's input list included `num_logits_to_keep`, but the hand-written feed omitted it; `session.run()` rejected the feed before inference. The report confirms zero inference calls and no access to Zerochi Core, identity, Vault, history, backups, avatar, IndexedDB, OPFS, Cache Storage, Firebase, or existing model cache. This is a probe implementation defect, not a demonstrated WebGPU incompatibility.

A separate v0.1.1 probe adds the ONNX-required int64 scalar `num_logits_to_keep=1` (rank-0 tensor) to the feed. It retains the same pinned model/runtime and isolation boundary. Static tests and Pages deployment are in progress; the device must run this new version before any claim of real-model inference success.

Cold-start note: model session creation took about 31 seconds. Safari's ordinary HTTP cache may or may not reuse previously fetched weight data; the page does not control that cache. Do not assume this 255 MiB transfer will be free on retry.


### v0.1.1 validation and publication — 2026-12-18

- Research-branch full regression suite passed: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/50244412420 (head `1c6a50f425817d3a8d768491894c43a2922c37b1`).
- An earlier run on the page-add commit also passed: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/50244407766.
- GitHub Pages deployment succeeded: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/50244400292.
- Fetched the published file back from the Pages branch. SHA `30903cc0faf46626b03f32788aa8ab68a75f975c`, 15,326 characters; it matches the research-branch page and contains the scalar input feed.
- Published same-PWA filename: `trial0-lfm25-350m-webgpu-probe-v011.html`.
- The v0.1.0 source and installed PWA entry remain unchanged.
- Next device gate: user must explicitly navigate from the installed v0.8.3 PWA via its existing same-PWA filename field and run v0.1.1. Safari may reuse previously fetched model bytes through its own HTTP cache, but this is not guaranteed; plan for a possible repeat transfer of about 255 MiB. No actual v0.1.1 device inference result exists yet.


## Second iPhone run — 2026-12-18 JST (v0.1.1)

User supplied the v0.1.1 device report:
- Tokenizer load 648 ms; WebGPU ONNX session creation 38,509 ms.
- Model session creation succeeded; first inference attempt failed at generation.
- Error: `Unexpected input data type. Actual: tensor(float), expected: tensor(float16)`.
- Inference count remained 0; no generated tokens or text.
- WebGPU adapter and shader-f16 remained available; no personal/core/vault/history/backup/avatar or existing storage/cache access reported.

Root-cause analysis:
- v0.1.1 initialized every `past_conv*` and `past_key_values*` cache input as float32.
- The pinned model revision's `config.json` explicitly maps `transformers.js_config.kv_cache_dtype.q4f16` to `float16`. Source: https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/config.json
- Therefore float32 cache feeds are incompatible with the Q4F16 graph's float16 cache inputs. The precise first offending cache name is not reported by ORT in this error; v0.1.2 switches both convolution and attention cache initializers to float16.
- Safari iOS 26.6 supports Float16Array; source: https://caniuse.com/mdn-javascript_builtins_float16array
- ONNX Runtime Web accepts Float16Array for float16 tensors at runtime; see https://github.com/microsoft/onnxruntime/issues/26741 and https://onnxruntime.ai/docs/api/js/interfaces/Tensor.html
- Note: the model README's older generic JavaScript sample initializes caches as float32, but the exact pinned revision's config is more specific to Q4F16 and is the basis for the correction. Do not assume the next run succeeds until device-verified.

## v0.1.2 correction staged — 2026-12-18 JST

- New isolated page `trial0-lfm25-350m-webgpu-probe-v012.html`.
- Both `past_conv*` and `past_key_values*` cache tensors now use `ort.Tensor('float16', new Float16Array(...))`.
- Adds a preflight guard for Float16Array availability and reports intended cache dtype.
- Keeps the int64 scalar `num_logits_to_keep=1`, same pinned Q4F16 model/runtime, WebGPU-only provider, ConstantFolding workaround, 16-token cap, explicit start gate and storage isolation.
- Adds regression test `tests/zerochi-lfm25-350m-webgpu-probe-v012.test.mjs`.
- Page/test publication workflow status is pending at time of this note.


## LFM2.5-350M real iPhone inference reached — 2026-12-18 JST

The user supplied a successful v0.1.2 report from the actual iPhone 16 / Safari 26.6 standalone PWA. The corrected Q4F16 float16 cache tensors and required int64 scalar input now pass validation, and a real model session completed 16 autoregressive inference iterations on Apple WebGPU.

Verified result:
- `status=success`, `error=null`, `modelLoaded=true`, `inferenceCount=16`.
- Q4F16 pinned LFM2.5-350M revision `d11593f`; ORT Web 1.31.1; Transformers.js 4.3.2; WebGPU-only.
- Tokenizer 557 ms; model session creation 27,020 ms; generation 433 ms for 16 tokens; average 27 ms/token (~37 tokens/s); total 28,078 ms.
- First generated token 117 ms. The short Japanese output starts with `こんにちは！ゼロちの開発者として、短いメ`, then stops because the diagnostic maximum is 16 tokens.
- No Core, personal identity, Vault, history, IndexedDB, OPFS, Cache Storage, Firebase, backup, avatar, existing model cache or Service Worker access/mutation.

Pipeline and source:
- Research full suite passed: run 50245017532.
- Pages deployment succeeded: run 50245009747.
- Research and Pages page source match exactly, blob SHA `12e94c1b794d608749feeac0902033d9fe3da471` (15,550 chars).

This closes the first real-model feasibility gate: **LFM2.5-350M Q4F16 inference via WebGPU is now proven on the user's iPhone Safari environment.** It does not yet establish response quality, long generation, multi-turn behavior, resource headroom, offline persistence, repeated cold-start reliability, or production suitability. Model-session creation at ~27 seconds remains a significant initial latency.

Next: isolated v0.1.3 longer Japanese generation test (approximately 64 tokens), still explicit-start and storage-isolated. After that, test repeated prompts and only then examine how an inference engine could be attached to an independent Zerochi Core. Do not fold model weights or transient session state into the individual identity.


## v0.1.3 longer-generation validation and next device gate — 2026-12-18 JST

A separate v0.1.3 probe extends only the generation cap from 16 to 64 tokens, retaining the proven LFM2.5-350M Q4F16 / ORT WebGPU setup and storage-isolation boundary. It is intended to check a longer Japanese output and KV-cache progression.

- Research full regression suite: SUCCESS, run 50246022788.
- Pages deployment: SUCCESS, run 50245667667.
- Research and Pages files match exactly: SHA `839a0547ea0fdc2228ffb16aa41bc049e8a5e7c7`, 15,548 characters.
- Same-PWA filename: `trial0-lfm25-350m-webgpu-probe-v013.html`.
- The older v0.1.2 test's malformed event-handler assertion was corrected; no inference/runtime code change was needed for that test cleanup.

User action is now required for the next gate: from the installed v0.8.3 PWA's existing filename field, navigate to v0.1.3 and explicitly run it. The run may request the same ~255 MiB model asset again if Safari's ordinary HTTP cache does not reuse it. No need to reinstall, clear site data or change existing personal storage.

Passing v0.1.3 would strengthen evidence for longer single-turn generation only. It will not prove repeated cold-start reliability, multi-turn conversation, context-window limits, robust Japanese quality, memory/thermal headroom, offline persistence or production suitability. Next after that: inspect output and timings; then design a distinct, bounded second-turn test only if the 64-token run is stable.


## Multi-turn engine-adapter architecture prepared — 2026-12-18 JST

Added design-only note `ZEROCHI-LFM25-MULTITURN-ENGINE-ADAPTER-DESIGN-20261218.md`.

Key architectural conclusion: Core v0.9.6 already accepts a `messages` array through its engine-adapter boundary and independently builds it from encrypted turn history plus selected user-entered memories. A later ORT adapter can keep the model as a replaceable inference engine without moving identity or persistent memory into the model. Recommended first multi-turn test: full prompt rebuilt from supplied history each turn, fresh empty KV/conv cache per turn, one still-loaded ONNX session reused across two turns, and release after the second turn. KV cache remains ephemeral and is never persisted.

This is only a design preparation. Do not implement v0.1.4 until the user-supplied v0.1.3 64-token report is inspected and meets stability criteria. No existing Core, Vault, identity, model cache, PWA or avatar was changed.


## Model asset storage / offline boundary — 2026-12-18 JST

Added design-only note `ZEROCHI-LFM25-MODEL-ASSET-STORAGE-DESIGN-20261218.md`.

The candidate future storage path is a dedicated Cache Storage namespace, not the existing SmolLM cache and not the encrypted Core Vault. The installed PWA has a direct-stream Cache Storage precedent, and ONNX Runtime Web accepts Blob external data. However, iPhone writes at the exact 254,965,760-byte weight size remain untested, and ONNX Runtime still materializes external weights into memory during load. OPFS API presence alone is not evidence of reliable file I/O.

The note records the required immutable asset checksums, incomplete tokenizer manifest, origin-wide Safari eviction caveat, full-origin scope of `navigator.storage.persist()`, missing runtime assets for offline operation, and staged read/write validation order. No storage operation or PWA/Core modification was performed.

Do not proceed with large model storage until v0.1.3 longer-generation report and then a bounded two-turn LFM2.5 test have passed. After that: read-only storage inventory, disposable OPFS round-trip, separate large Cache Storage trial, and only then evaluate a dedicated model asset cache.


## v0.1.3 model-size warning correction — 2026-12-18 JST

Corrected the user-facing size label before the next iPhone test: pinned Q4F16 external weight bytes are 254,965,760 bytes, approximately 243.15 MiB. The previous “255 MiB” label was a unit-conversion/display error. The page now reports both exact bytes and binary MiB, and a regression test verifies them.

- Research full suite passed: run 50248584068.
- Pages deployment succeeded: run 50248474491.
- Research and Pages HTML match exactly: SHA `fe745e5cfbf2314140eeffeb11ab37340e4f814a`.
- No model/runtime code, Core, PWA, identity, Vault, old cache, backup, avatar, Service Worker or manifest was changed by this label correction.

The next required user gate remains the v0.1.3 64-token device run. Its exact asset list and full transfer size are not yet fully enumerated; the weight size is known and tokenizer/runtime assets are additional.
