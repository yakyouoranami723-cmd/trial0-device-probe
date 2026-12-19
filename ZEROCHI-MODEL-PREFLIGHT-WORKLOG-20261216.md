# Zerochi model preflight work log
Date: 2026-12-16 JST
Branch: `work/zerochi-model-preflight-20261216`
Base: `research/zerochi-japanese-model-evaluation-20261216`

## Objective
Separate the Japanese-capable model selection question from the old SmolLM2 runtime debugging and from the iPhone-only Shortcuts experiment. Prepare a safe read-only step before any model download.

## Completed
1. Recovered and used the 2026-12-16 reset audit as the current project boundary record.
2. Confirmed that the project is an independent AI individual / Raimei test subject, not merely an iPhone chatbot.
3. Froze Apple Shortcuts as an optional one-off iPhone comparison; it is not a deployment requirement.
4. Kept SmolLM2-135M only as a runtime regression fixture, not the Japanese conversational model.
5. Compared three model routes:
   - Japanese-enhanced Qwen3-0.6B_WBD GGUF with a llama.cpp/WASM browser adapter;
   - Qwen3-0.6B ONNX q4f16;
   - Qwen2.5-0.5B-Instruct ONNX q4f16.
6. Researched wllama as a separate browser-side llama.cpp/WASM adapter. It documents worker-based inference, direct GGUF loading, CPU WASM, OPFS model caching, and a Safari compatibility package. Safari compatibility uses a slower Asyncify fallback; actual iOS 26.6 PWA behavior remains unverified.
7. Created a read-only candidate comparison prototype:
   - `trial0-model-preflight-v01.html`
   - no model fetches, no downloads, no cache writes, no IndexedDB access, no service-worker registration, no production integration.
   - explicitly shows that full asset manifest and total transfer/storage remain unknown.
8. Added static Node tests:
   - `tests/zerochi-model-preflight-v01.test.mjs`
   - checks script syntax, candidate identities, known-vs-unknown file sizes, no-download behavior and no access to existing Trial Zero storage.
9. Added isolated GitHub Actions workflow:
   - `.github/workflows/verify-zerochi-model-preflight-v01.yml`
10. Updated the research baseline with wllama/Safari compatibility caveats and the next work order.
11. Corrected the WBD model size arithmetic using the immutable Hugging Face LFS manifest: 325,085,216 + 314,362,336 = 639,447,552 bytes = about 609.8 MiB. Earlier 609.4 MiB wording was an arithmetic error; decimal MB vs binary MiB explains the rounded UI display.
12. Added a separate read-only browser capability probe page:
   - `trial0-browser-capability-probe-v01.html`
   - reports WASM, SIMD, JSPI, Worker, SharedArrayBuffer, cross-origin isolation, OPFS API presence, WebGPU, hardware thread count, optional device memory, and storage estimate.
   - performs no model/runtime download, no OPFS or IndexedDB write, no Service Worker registration, and no external telemetry.
13. Added Node static tests and GitHub Actions verification for the browser capability probe. Run `49703682148` completed successfully.
14. Replaced the incomplete browser-feature coverage with `trial0-browser-capability-probe-v02.html`, which tests the exact wllama-relevant feature families: WASM SIMD, exception handling, JSPI, relaxed SIMD, Worker, SharedArrayBuffer, cross-origin isolation, multithread viability, OPFS API, WebGPU, and storage estimate. It remains read-only and does not load model/runtime assets.
15. Added `tests/zerochi-browser-capability-probe-v02.test.mjs` and `.github/workflows/verify-zerochi-browser-capability-probe-v02.yml`. Run `49704381080` completed successfully.
16. Added `ZEROCHI-WBD-WLLAMA-TECHNICAL-EVALUATION-20261216.md`, documenting the immutable WBD model revision and exact shard byte counts/SHA-256 hashes; wllama 4.1.0 upstream commit and matching compat package; Safari fallback; COOP/COEP multithreading requirement; OPFS isolation; quality caveats; and staged test plan.
17. Added `trial0-model-preflight-v02.html`, with the exact WBD model size and immutable revisions, quality caveats, and a no-download status report. Added static tests/workflow. Run `49704540380` completed successfully.
18. Added `.github/workflows/verify-zerochi-research-branch.yml` to run the entire existing static regression suite (`node --test tests/*.test.mjs`) on this research branch. Full suite Run `49704694078` completed successfully.
19. Selected jsDelivr's immutable GitHub-commit URL as the clean hosting route for the read-only browser probe. It is a different origin from the canonical GitHub Pages PWA and therefore outside that PWA's Service Worker scope; it does not require a new PWA installation. The exact file exists in the verified branch commit. The CDN delivery itself has not been independently fetched by this environment, so the user-facing link should be treated as the first device-access check, not as a verified Pages deployment.

## Safety / preservation
- No model was downloaded.
- No inference was executed.
- No Pages deployment was made.
- No change was made to `main`, the canonical Pages branch, the existing PWA, install identity, IndexedDB, encrypted Vault, backup data, GLB, or existing model cache.
- No Apple Shortcuts setup is required from the user.
- The preflight prototype is not yet published into the existing PWA scope.

## Current recommendation
Primary research route: test feasibility of Japanese-enhanced Qwen3-0.6B_WBD GGUF through wllama's browser WASM adapter, because it directly addresses Japanese-language fit and provides a different runtime architecture from the failed tiny ONNX experiment.

This is a research priority only, not a production model selection. Safari compatibility fallback, memory pressure, complete download size, OPFS persistence, and Chromebook performance remain unverified.

Secondary route: Qwen3-0.6B ONNX q4f16 for a same-stack comparison. Qwen2.5-0.5B-Instruct ONNX remains a smaller control.

## Required before user device testing
- Pin immutable model and runtime revisions.
- Enumerate every required asset, including runtime WASM variants and tokenizer/template files.
- Calculate exact total download and storage bytes.
- Determine OPFS / browser storage behavior and rollback boundaries.
- Assess peak-memory risk for iPhone 16 and the actual school HP Chromebook.
- Build a user-facing explicit download gate only after the manifest is complete.

## Current blocker
The preflight page is intentionally informational. The exact complete asset manifest has not yet been established. WBD's model-card/file-tree size notation has been reconciled: 325 MB + 314 MB = 639 decimal MB, approximately 609.4 MiB, which is consistent with the model card's rounded 610 MB figure. GitHub accepted the static test and workflow files, but the workflow-run lookup returned no run; therefore CI is not claimed as passed. The page and work log were re-fetched from the branch successfully. No user action is needed yet; the next work remains immutable revision pinning and manifest verification.


## Purpose reset and recovery release (2026-12-16 JST)

The model-selection experiment is no longer the next user task. The user reported that the provided jsDelivr static-file URL showed HTML source as text. This was a delivery mistake: the capability probe must be served as an HTML document from the existing GitHub Pages site and reached from the existing PWA home, not via a raw-file CDN URL.

Source documents re-read:
- `ライメイとゼロち_統合開発説明書.md` §§5–8.
- `00_統合研究開発白書_20261122.md`.
- `Raimei_Research_Before_Prototype_Procedure_v1.0_20261205.md`.
- `Raimei_Document_Sync_Rule_v1_20261203.md`.
- `ライメイ_仕様決定第1ラウンド_回答とバンド履歴照合_20261122.md`.
- Pages branch index, sw.js, manifest; Core v0.9.1 source audit/tests; v0.9.2–v0.9.6 device logs and user diagnostics.

Design correction:
- Trial Zero is an independent AI individual / personal companion and Raimei test subject. Its ID, persona, conversation history, long-term memory, permission boundary, audit, backup/restore and avatar continue independently from model weights.
- The user-facing MVP is the existing iPhone Home Screen PWA; the school Chromebook remains the development/comparison device. iPhone is the first actual test device, not a permanent product lock-in.
- The candidate Qwen3/WBD + wllama route is not adopted. No model should be downloaded until actual device/browser baseline, existing Core and storage/recovery boundaries are validated.
- Old v0.9.2–v0.9.6 model experiments are history/regression evidence, not current required steps.
- Apple Shortcuts remains a one-off comparison only, not a product setup requirement.

New general no-download capability page:
- `trial0-browser-capability-probe-v03.html` checks browser/standalone context, WASM and runtime features, storage estimate (read-only), and WebGPU Adapter/Device acquisition/release.
- It performs no model/runtime download, no inference/compute workload, no IndexedDB/OPFS/Cache Storage writes, no persistence request, no Service Worker registration, and no access to personal Core data.
- Static test `tests/zerochi-browser-capability-probe-v03.test.mjs`.
- Pages home entry test `tests/zerochi-pages-entry-v14.test.mjs`.
- Full research branch test run `49722989082`: SUCCESS.

Published recovery release:
- Pages branch `trial0-v0.2.1-diagnostics`, commit `a052da7a12aada26082c33532e0a01a6aa0bce58`.
- Pages deployment run `49723166016`: SUCCESS.
- Published route: `https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-browser-capability-probe-v03.html`.
- Atomic commit changed only `index.html`, `sw.js`, and the new capability page.
- Service Worker shell cache advanced v13→v14, precaches v0.3 page; old caches retained, no cache deletion.
- Manifest blob unchanged: `28895fa519965bffd840bceee19abd5f1d58b6e3`; install id/start_url/scope/display untouched.
- The Pages root `index.html` presents one device-check action and collapses historical links. This is not the screen the user identifies as the installed Zerochi PWA; the actual current app entry is `trial0-pwa-model-install-v083.html`. Do not assume the root index card appears inside v0.8.3.
- Live browser rendering still awaits user-device confirmation; GitHub Pages deployment success verifies publish pipeline, not the user's Safari rendering outcome.

Corrected user gate (supersedes the original top-card instruction):
- The user's installed PWA entry is `https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-pwa-model-install-v083.html?fresh=20261119&utm_source=chatgpt.com`.
- Open that existing Home Screen icon and scroll to `今後も同じPWAから開くための案内`.
- Put `trial0-browser-capability-probe-v03.html` in its existing filename input and tap `同じPWA内で次の診断に移動`. The page's code validates a `trial0-*.html` filename and navigates within the existing Pages origin/scope.
- The capability page is already deployed in the same Pages project and listed in SW v14. The root `index.html` card is not visible on the v0.8.3 screen; the previous response incorrectly assumed it was.
- Then run the read-only capability check and provide its JSON. Repeat from Chromebook Chrome.
- Do not reinstall, create another app icon, clear site data, download a model, or alter existing personal data/cache.




## Entrypoint correction — 2026-12-16
The user explicitly corrected the app URL and confirmed that v0.8.3 is the current Zerochi PWA screen. Earlier notes that point the user to a top card on the root index were inaccurate for this installed app. The new v0.3 page itself and its v14 deployment remain valid; only the user-facing navigation instructions were wrong. Use the already existing filename-navigation field on v0.8.3. Do not patch the cached v0.8.3 document or change its install/cache state as a navigation workaround.


## Real iPhone capability report — 2026-12-16

Received from the user from the v0.3 read-only capability page. Timestamp `2026-12-16T05:17:10.945Z` UTC (14:17:10.945 JST).

Observed:
- Safari on iOS; platform iPhone; secure context/online/standalone all true.
- Service Worker controller false.
- hardwareConcurrency 4; deviceMemory hint unavailable.
- WebAssembly, SIMD, exception handling, Worker true.
- JSPI, Relaxed SIMD, SharedArrayBuffer, crossOriginIsolated and WASM multithreading false.
- OPFS API, storage estimate API and WebGPU API true.
- Storage usage 162,137,184 bytes (~154.6 MiB); origin quota 41,231,686,042 bytes (~38.4 GiB). This is not a free-space or RAM measurement.
- WebGPU Device create/release succeeded; feature `shader-f16` is present. No compute shader ran.
- No writes, model downloads, inference, or access to existing app data.

Interpretation / limits:
- iPhone supports a single-threaded WASM SIMD path; multithreading must not be assumed.
- WebGPU deserves a controlled small-workload comparison, but API/Device success does not prove ONNX Runtime WebGPU or any model works.
- OPFS was only detected, not exercised.
- `serviceWorkerController=false` is explained by the actual v0.8.3 file: it contains `apple-mobile-web-app-capable` metadata but no manifest link or Service Worker registration. The root index has registration code, but this user's standalone entry is v0.8.3. Therefore SW v14 deployment alone does not establish control of the installed app. Do not register or alter SW until deliberate design/audit.
- The v0.8.3 app can still call Cache Storage directly; lack of SW control is not by itself proof that model cache APIs fail.

Chromebook report pending. No architecture chosen and no model download authorized by this report.


## Stable ORT WebGPU compatibility probe — staged 2026-12-16

Current iPhone capability result makes a tiny ONNX Runtime test the next useful technical gate. A simple WebGPU Device creation is not equivalent to an ONNX Runtime Web execution provider working.

Research:
- npm currently lists stable `onnxruntime-web@1.31.1`; the previously staged tiny probe used `1.31.0-dev.20260914-8d85527a0`.
- jsDelivr's exact 1.31.1 package directory exposes `ort.webgpu.bundle.min.mjs`, `ort-wasm-simd-threaded.asyncify.mjs`, and `ort-wasm-simd-threaded.asyncify.wasm` (about 27.42 MiB for the WASM binary).
- Transformers.js current release notes mention WebGPU enabled for Safari 26+, but ONNX Runtime Web's browser matrix still marks WebGPU unsupported on iOS Safari. This discrepancy warrants a controlled runtime smoke test rather than assuming either outcome.
- Official ORT environment typings distinguish the Asyncify artifact used by its native WebGPU bundle from the JSEP artifact used by the default JSEP build.

Staged `trial0-ort-webgpu-tiny-probe-v040.html` on the research branch:
- Pins stable ORT Web 1.31.1.
- Creates a 2-element synthetic ONNX Relu graph in memory; expected output [0,2].
- Requests WebGPU only and releases the session.
- Fetches only the ORT runtime assets after explicit user action; no LLM model, model cache, personal Core data, identity, Vault, conversation history, IndexedDB, Cache Storage, OPFS, Firebase, backup, or avatar access.
- No Service Worker registration/update and no persistent storage request.
- Result is only a tiny-graph compatibility signal, not model feasibility or speed.

Do not run this on the iPhone until the full static test suite passes and the exact page is deployed in the same Pages scope. User action will be needed to execute the test; no model download is involved.


## Publication record — 2026-12-16

The stable ORT 1.31.1 tiny WebGPU compatibility page is published on the existing Pages branch at:
`https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-ort-webgpu-tiny-probe-v040.html`

The Pages branch publication commit is 666b8bbd85a3238f6c316e38ed6eea1041878478. Only the new HTML page was added; `sw.js`, manifest, root index, and current v0.8.3 app page were not modified. The current v0.8.3 filename navigation accepts this `trial0-*.html` route.


## Final verification / deployment — 2026-12-16
- Research branch full Node test suite passed on final filename commit: run 49746191257.
- Pages deploy run 49746243553 completed successfully.
- Published page source verified via GitHub Pages branch; blob SHA `b7a0df1e770a1b2a9a5b6f7665bd89c03ec68999`, 12,311 characters.
- Published URL: `https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-ort-webgpu-tiny-probe-v040.html`.
- The assistant's web viewer cannot render/inspect this Pages route; actual Safari view and ONNX Runtime execution are not claimed verified.
- This publication added only the probe HTML; no SW, manifest, installed v0.8.3, model cache, IndexedDB, Vault, backup or avatar modifications.
- The next user action is to navigate from the existing v0.8.3 app using the filename field and explicitly run the probe. Runtime-only download is about 27.4 MiB; no LLM model is downloaded.


## LFM2.5-350M real-model gate — 2026-12-16

### Research outcome
- LFM2.5-350M-ONNX model card claims Japanese support among 10 languages and describes a 350M instruction-tuned text model. It warns it is not recommended for knowledge-intensive tasks/programming.
- ONNX Q4F16 external weights: approximately 255 MB; graph 183 KB; tokenizer files around 3 MB. Model repo listing is pinned to revision `d11593f`.
- Transformers.js 4.3.2 release notes explicitly enable WebGPU on Safari 26+.
- ONNX Runtime's generic browser matrix remains conservative and still marks WebGPU unsupported on iOS Safari. This must be treated as a compatibility tension, not a contradiction to dismiss: our tiny direct ORT test passed, but a real model is still unproven.
- ONNX Runtime issue #33793 documents potential tied-embedding ConstantFolding memory amplification on iOS Safari. It reports a workaround by disabling only ConstantFolding, with no observed output/speed penalty in their tests. It does not establish the exact user's device will succeed.

Sources:
- https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX
- https://github.com/huggingface/transformers.js/releases
- https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- https://github.com/microsoft/onnxruntime/issues/33793

### Probe staged
`trial0-lfm25-350m-webgpu-probe-v010.html`
- Explicit user action required before any model download.
- Model: LiquidAI/LFM2.5-350M-ONNX, revision d11593f, Q4F16 weights (~255 MiB).
- ORT Web 1.31.1 WebGPU + matching Asyncify WASM; Transformers.js 4.3.2 tokenizer.
- Browser cache disabled for Transformers.js.
- ONNX session extra config disables ConstantFolding to mitigate documented memory duplication.
- Short Japanese prompt; greedy diagnostic output capped at 16 tokens.
- Captures load/inference timings and output; releases session.
- No Core/Vault/history/identity, IndexedDB, Cache Storage, OPFS, Firebase, backup, avatar or existing app model-cache access. Safari-managed HTTP cache is not controlled.
- No automatic downloads; the page warns of the approximate download size and possible Safari memory termination before the user chooses to start.
- No production app or PWA infrastructure changes.

Research branch static suite passed: run 49758067297.

Interpretation: this is the first real LLM runtime feasibility gate, not model selection. Passing does not prove quality or durable offline persistence; failure stage and exact error will guide next action.


### Test and publication confirmation — 2026-12-16
- Static test suite including the new LFM2.5 probe tests passed: run 49758098701.
- Published on Pages branch by commit `45d5a2289007c9a2ec4ebdf11d56a2d88adf6caf`.
- GitHub Pages deployment completed successfully: run 49758190502.
- Published page source fetched back and verified: blob SHA `878369a10dc4695032bfc80d4e4a8933c13bbd16`, 14,954 characters.
- Same-PWA route: `trial0-lfm25-350m-webgpu-probe-v010.html`.
- No user iPhone model execution has happened yet. The ~255 MiB model is not downloaded until the user explicitly presses the page's start button.


## First iPhone run — 2026-12-18 JST

User supplied the first real-model LFM2.5-350M iPhone report from the v0.1.0 probe.

Observed:
- iPhone Safari 26.6; online, secure context, standalone PWA, WebGPU API and Apple WebGPU adapter all reported available.
- Tokenizer load: 1,163 ms.
- ONNX Runtime WebGPU session creation: 31,131 ms.
- The session was created successfully with the pinned Q4F16 model; modelLoaded=true.
- Inference did not execute: inferenceCount=0, generatedTokens=null, outputText=null.
- The first session.run() failed before model execution with: `input 'num_logits_to_keep' is missing in 'feeds'`.
- Total test duration 32,386 ms; session release 3 ms.
- No Core/identity/Vault/history/backup/avatar/IndexedDB/OPFS/Cache Storage/Firebase/existing model-cache access or mutation was reported.

Interpretation:
- This is not evidence that iPhone WebGPU cannot run the real model. Runtime and WebGPU session creation reached completion; the first run was rejected because the probe omitted a required graph input.
- The observed ONNX input-name list explicitly includes `num_logits_to_keep`.
- The related LFM2 ONNX reference uses an int64 scalar value 1 for this input. The next isolated probe therefore adds `num_logits_to_keep = Tensor('int64', [1n], [])` to every feed. This is a targeted correction, not yet device-verified.
- The ~31-second session-creation time is a substantial cold-start cost. Whether Safari reuses the previously fetched weights is unknown; page code disables Transformers.js browser cache but does not control Safari's HTTP cache.
- The first test does not establish generation speed, answer quality, long-session behavior, persistent offline availability, or suitability as the production model.

## Corrected probe staged — 2026-12-18 JST

- Added `trial0-lfm25-350m-webgpu-probe-v011.html` as a separate version; v0.1.0 remains unchanged.
- Adds the required int64 scalar `num_logits_to_keep=1` to each inference feed and records this in the report.
- Keeps the same pinned model revision, Q4F16 weights, ORT WebGPU 1.31.1, Transformers.js 4.3.2, ConstantFolding workaround, bounded 16-token test, no-auto-run gate, and no-personal-storage boundary.
- Added `tests/zerochi-lfm25-350m-webgpu-probe-v011.test.mjs`.
- Pages branch source SHA: `30903cc0faf46626b03f32788aa8ab68a75f975c`.
- Research branch source SHA: `30903cc0faf46626b03f32788aa8ab68a75f975c`.
- Research test source SHA: `d7351dbb7e2f527094bb2450eada680aa7e602cd`.
- Static suite and Pages deployment were triggered; final workflow status and device execution remain pending at this log entry.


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


## v0.1.2 validation, publication, and first successful iPhone inference — 2026-12-18 JST

### Source and pipeline verification
- Research branch full regression suite: SUCCESS, run 50245017532 (head `6865cf6565ad7616d1e11016f88028c64f1ab793`).
- GitHub Pages deployment: SUCCESS, run 50245009747 (head `2b2aa6aadd0002a35d0641376cc6b748af574234`).
- Fetched the v0.1.2 HTML back from both `work/zerochi-model-preflight-20261216` and `trial0-v0.2.1-diagnostics`; both have identical blob SHA `12e94c1b794d608749feeac0902033d9fe3da471` and 15,550 characters.
- Published same-PWA filename: `trial0-lfm25-350m-webgpu-probe-v012.html`.
- Installed v0.8.3 page, manifest, Service Worker, Core, ID, Vault, existing cache, backup and avatar were not modified by this probe.

### User-supplied actual iPhone report
- Tested at `2026-12-18T07:06:26.902Z` UTC (16:06:26.902 JST), completed at `2026-12-18T07:06:54.980Z` UTC.
- Device/browser: iPhone, Safari 26.6, standalone PWA, online and secure context.
- Model: `LiquidAI/LFM2.5-350M-ONNX`, pinned revision `d11593f`, Q4F16, 350M parameters; WebGPU-only with ORT Web 1.31.1 and Transformers.js 4.3.2.
- The corrected float16 cache feeds and int64 scalar `num_logits_to_keep=1` were accepted. Model session loaded successfully and `session.run()` completed 16 inference iterations.
- Status `success`, error `null`, `inferenceCount=16`, `generatedTokens=16`.
- Japanese output began: `こんにちは！ゼロちの開発者として、短いメ`. This is expected to be truncated because the diagnostic cap is 16 tokens; it is not a completed answer-quality evaluation.
- Timing: tokenizer 557 ms; model-session creation 27,020 ms; first token 117 ms; generation total 433 ms for 16 tokens; mean 27 ms/token (about 37 tokens/s); session release 2 ms; total elapsed 28,078 ms.
- Per-token timings in ms: 117, 31, 20, 18, 18, 20, 24, 21, 22, 18, 18, 20, 19, 21, 17, 29.
- Adapter reports Apple WebGPU and `shader-f16`; maxBufferSize 1 GiB. WASM multithreading remains unavailable (`crossOriginIsolated=false`, SharedArrayBuffer unavailable); run used one WASM thread.
- Probe reports no access or mutation of Cache Storage, IndexedDB, OPFS, local/session storage, Firebase, Trial Zero Core, personal identity, Vault, conversation history, existing model cache, backup, avatar, or Service Worker.

### Interpretation and boundary
This is the first verified real-model inference on the user's actual iPhone Safari/PWA. It proves that the pinned LFM2.5-350M Q4F16 ONNX model can load and generate tokens through the WebGPU path in this environment. The prior float16-cache correction is device-verified.
It does not yet prove:
- answer quality or robust Japanese conversational competence beyond a short prefix;
- long-form generation, EOS behavior, repeated prompts or multi-turn conversation;
- stability across repeated cold starts or longer sessions;
- peak RAM/GPU memory use, thermal behavior, or Safari termination margin;
- reliable offline persistence or browser-cache durability;
- production suitability or integration with the Zerochi identity/Core/Vault.
The approximately 27-second model-session creation is a significant cold-start cost. The 433-ms generation period is fast after the session is ready, but must not be mistaken for end-to-end cold-start latency.

### Next gate
Prepare an isolated v0.1.3 longer-generation diagnostic (about 64 tokens) using the same pinned model/runtime and the same storage/privacy boundary. Its purpose is to inspect complete Japanese output and modestly longer KV-cache progression, not to benchmark maximum context or select the production model. Keep explicit user start, bounded generation, session release, no persistent model caching, and no access to existing personal data. Only after that should repeated prompts / multi-turn state be tested in a separately bounded step.


## v0.1.3 longer-generation probe validation and publication — 2026-12-18 JST

Purpose: extend only the bounded generation cap from 16 to 64 tokens, keeping the same pinned LFM2.5-350M Q4F16 model/runtime and the same privacy boundary. This is a longer autoregressive/KV-cache progression and Japanese-output inspection step, not a max-context or production benchmark.

Source / test / deployment:
- New isolated page: `trial0-lfm25-350m-webgpu-probe-v013.html`.
- Adds regression test: `tests/zerochi-lfm25-350m-webgpu-probe-v013.test.mjs`.
- Research full regression suite passed: run 50246022788, head `2aeabb2916248cb3e5f1ab87d4df404eaede56a4`.
- Pages deployment succeeded: run 50245667667, head `2c8b2668814a7c0080ee15648aff565435020524`.
- Fetched both research and Pages copies; exact matching blob SHA `839a0547ea0fdc2228ffb16aa41bc049e8a5e7c7`, 15,548 characters.
- Published same-PWA filename: `trial0-lfm25-350m-webgpu-probe-v013.html`.
- Static regression cleanup: full-suite run exposed a malformed click-handler assertion in the older v0.1.2 test file; fixed it to inspect the literal event-handler line. The v0.1.3 test uses the same literal assertion. The production probe logic was not changed to fix this test issue.

Unchanged safeguards:
- Model remains `LiquidAI/LFM2.5-350M-ONNX` revision `d11593f`, Q4F16.
- ORT Web 1.31.1; Transformers.js 4.3.2; WebGPU only; ConstantFolding disabled.
- Float16 cache tensors; int64 scalar `num_logits_to_keep=1`; one WASM thread.
- Explicit start button, max 64 generated tokens, session release.
- No Core/identity/Vault/history, IndexedDB, OPFS, Cache Storage, local/session storage, Firebase, backup, avatar, existing model cache, or Service Worker access/mutation.
- Same pinned model assets are requested. Safari may or may not reuse its normal HTTP cache; allow for the possibility of another ~255 MiB transfer.

Next user gate: run v0.1.3 once from the installed v0.8.3 PWA's existing filename navigation field. Do not clear site data or reinstall. Review the report's status, generatedTokens, outputText, perTokenMs, total/session timings and safety flags. Passing this longer probe still will not establish multi-turn conversation, offline persistence, peak memory margin, long-session stability or production suitability.


## Multi-turn / Core-adapter design research — 2026-12-18 JST

Created `ZEROCHI-LFM25-MULTITURN-ENGINE-ADAPTER-DESIGN-20261218.md` (design only; no Core or PWA integration).

The design note records:
- The pinned model's exact Q4F16 float16 cache configuration and ChatML-like chat template.
- The inspected Core v0.9.6 adapter interface (`cache/load/generate/release`) and its existing separation between `contextMessages`, encrypted turns/memories, and the inference engine.
- Historical two-turn CPU probe shape, in which turn 2 receives the actual assistant answer from turn 1 as part of the complete message array.
- Proposed ORT multi-turn design: rebuild the full prompt from Core-supplied messages on each turn, create fresh per-turn empty KV/conv cache, reuse the loaded ONNX session only across a small bounded foreground sequence, and never persist the inference cache or treat it as personal memory.
- Proposed v0.1.4 device experiment only after v0.1.3 passes: synthetic Japanese passphrase recall, 16–24 tokens per turn, separate runtime-success and context-recall outcomes.
- The model-card / ONNX-config context-length discrepancy (32,768 vs 128,000) and requirement to avoid assuming the larger number is a validated device limit.

Reviewed source paths and pinned model references are included in the design note. No existing app/Core file, identity, Vault, database, cache, backup, Service Worker, manifest, or avatar was changed.


## Model asset storage / offline design research — 2026-12-18 JST

Created `ZEROCHI-LFM25-MODEL-ASSET-STORAGE-DESIGN-20261218.md` (design only; no storage writes performed).

Main findings:
- Exact ONNX Q4F16 weight asset is 254,965,760 bytes (~243.15 MiB) and graph is 182,827 bytes; hashes and pinned full revision are recorded. Prior “255 MiB” display wording is a unit approximation and must be corrected in future UI.
- The installed v0.8.3 PWA already uses Cache Storage with direct Response streaming, but prior device evidence covered the old ~117 MB SmolLM file, not this ~243 MiB LFM2.5 weight.
- ONNX Runtime Web accepts Blob for external data, so an isolated Cache Storage namespace is a plausible candidate. The runtime still materializes sub-1GB external data into a Uint8Array during session initialization, so caching avoids repeat network transfer but not the main memory peak.
- OPFS is only API-detected on the user's iPhone; no create/write/read test has been run.
- Safari/WebKit storage quota and eviction are origin-wide. A new cache name prevents application-level collisions but does not isolate against origin-wide eviction.
- Do not call `navigator.storage.persist()` automatically: its scope is the whole origin, including Core Vault and the old SmolLM cache. Read-only `persisted()` status first; user consent would be required before a persistent-storage request.
- The current LFM2.5 probe is not offline: ORT JS/WASM and Transformers.js come from jsDelivr; tokenizer/model files from Hugging Face. A complete immutable manifest and runtime asset plan are still required.

No model/runtime file was downloaded or stored. No Cache Storage namespace was created, no OPFS writes, no persistence request, no Core, identity, Vault, old cache, backup, Service Worker, manifest, PWA or avatar changes.


## v0.1.3 exact asset-size label correction — 2026-12-18 JST

Before the user's next device run, corrected the v0.1.3 page's model-size warning and report:
- Pinned external weight file: 254,965,760 bytes = approximately 243.15 MiB.
- Previous display said “255 MiB”, which confused decimal MB with binary MiB. The exact byte count did not change; this was a display-unit correction.
- Added `expectedWeightFileBytes: 254965760` and changed `expectedWeightFileApproxMiB` to `243.15`.
- Static regression test checks both the exact numeric fields and visible warning text.
- Current full research-branch tests passed: run 50248584068, head `132cc9a88c657850dc978c4641c0f655fba475cb`.
- Current Pages deployment succeeded: run 50248474491, head `79a2f763149f9af35292ab4836e20582640c4c7e`.
- Fetched research and Pages versions after deployment; both are identical, blob SHA `fe745e5cfbf2314140eeffeb11ab37340e4f814a`.
- The page still separately warns that tokenizer files (a few MB) are also downloaded. Total transfer including graph/tokenizer/runtime has not been finalized as a complete manifest.

This correction does not change model weights, model revision, runtime, inference logic, 64-token cap, storage boundary or any existing personal data/cache.


## v0.1.3 result-capture failure and v0.1.4 recovery implementation — 2026-12-18 JST

### User-observed behavior
- User reports that the v0.1.3 64-token run appears to execute through completion, but the iPhone forcibly reloads the page before the result JSON can be copied.
- No v0.1.3 report JSON was captured, so the actual generated-token count, completion status and failure point remain unknown.
- The exact cause of the reload is not proven. WebKit WebContent termination under memory pressure is plausible given the ~243 MiB external model weights and WebGPU session, but a PWA/browser lifecycle reload has not been excluded.

### Source-level finding
- v0.1.3 kept the report only in the page's JavaScript variable and did not render it into the result panel until after awaiting `session.release()` in `finally`.
- It had no report recovery path if the page was reloaded/destroyed before the user copied it.
- This explains why an apparently completed inference could still leave no retrievable report, but does not establish why iOS reloads the page.

### v0.1.4 recovery implementation
- Added `trial0-lfm25-350m-webgpu-probe-v014.html` on both the Pages branch and research branch.
- Keeps the exact LFM2.5-350M Q4F16 revision `d11593f`, ORT WebGPU 1.31.1, Transformers.js 4.3.2, float16 cache, int64 `num_logits_to_keep=1`, WebGPU-only execution, ConstantFolding workaround and bounded 64-token test.
- Checkpoints diagnostic JSON into the current page URL fragment at test start, model-download start, after session creation, every 8 generated tokens, on error, immediately before session release, and after release.
- Restores the report after same-URL page reload. An interrupted run is marked as interrupted with its last completed-token checkpoint and partial output. If release was pending at the last saved checkpoint, release status is marked unverified.
- Makes the result visible and copy/download controls available before awaiting session release; gives the browser two animation frames to paint.
- Adds an explicit clear control that removes only the diagnostic URL fragment.
- Uses URL-fragment recovery only. Does not access localStorage, sessionStorage, IndexedDB, Cache Storage, OPFS, Firebase, Core, personal identity, Vault, turns, existing model cache, backup, avatar, Service Worker or manifest.
- Sharing the URL also shares the diagnostic report; this warning is displayed in the page.
- The mechanism protects report retrieval but does not reduce model peak memory or prove the cause of the forced reload.

### Verification and publication
- Research full regression suite after the final model-download-start checkpoint: SUCCESS, run 50265844913.
- Pages deployment after the final code refinement: SUCCESS, run 50265828494.
- Final page blob SHA in Pages and research branches: `5ba9fb02ec7774560b220127e49e1808716b7a6f`, 20,342 characters; branch copies match.
- Research page commit: `4958d97d2d259460af3f819751f2f92785586367`.
- Pages branch page commit: `eb13f0a14ecfb797756a748500090cfa67e1a7a7`.
- Regression test: `tests/zerochi-lfm25-350m-webgpu-probe-v014.test.mjs`.
- The live GitHub Pages endpoint could not be directly fetched by the available page reader in this run; successful Pages deployment and matching source blobs are confirmed.
- Actual iPhone execution of v0.1.4 remains pending.

### Next user/device gate
Navigate inside the installed v0.8.3 PWA to `trial0-lfm25-350m-webgpu-probe-v014.html` and run once. If the document reloads, the page should restore the last URL-fragment checkpoint and expose copy/download. Verify whether the same v0.1.4 URL (including its fragment) survives the reload. If iOS returns to the PWA's original start URL instead, that recovery transport will need a different design. Do not clear site data, reinstall the PWA, or modify existing personal storage.


## v0.1.4 recovery verification and 64-token iPhone result — 2026-12-18 JST

The user provided a full report after the recovery-capable v0.1.4 page was used. Its report version field says `0.1.3-lfm25-350m-webgpu-probe`, but it contains v0.1.4-only recovery fields (`recovery.method=same_page_url_fragment`, `restoredFromUrl=true`, checkpoint count 13). Source inspection found the cause: the v0.1.4 HTML title/footer were updated, but its internal `const VERSION` remained at the v0.1.3 value. Treat this report as a v0.1.4 execution with a version-label defect; the actual inference/recovery result is still valid.

Observed device result:
- iPhone Safari 26.6, standalone PWA, online, secure context, Apple WebGPU adapter.
- Pinned LFM2.5-350M Q4F16 model revision d11593f, ORT Web 1.31.1, Transformers.js 4.3.2, WebGPU only.
- Model session creation 36,606 ms.
- 32 prompt tokens; 64 generated tokens, all 64 inference calls completed.
- Generation 12,522 ms; average 196 ms/token (~5.1 tokens/s); first token 400 ms.
- Session release 8 ms; full test 49,990 ms.
- Non-empty Japanese output, but the answer was off-topic relative to the original capability prompt. Runtime success does not demonstrate conversational relevance/quality.
- `status=success`, `error=null`, `inferenceCount=64`.
- Recovery: 13 checkpoints, `lastCompletedTokenCount=64`, `lastStage=completed`, `sessionReleaseStatus=released`, `restoredFromUrl=true`.
- Existing Core/identity/Vault/history/IndexedDB/OPFS/Cache Storage/Firebase/model cache/backup/avatar/SW flags all report no access or mutation.
- This confirms URL-fragment report restoration was exercised successfully. The JSON does not identify whether the reload was automatic OS action or manually initiated.
- Token latency was variable (32–815 ms per token in the supplied list), slower than the 16-token test; memory/thermal causes remain unproven.

## v0.1.5 two-turn LFM2.5 probe implementation — 2026-12-18 JST

- Added `trial0-lfm25-350m-webgpu-two-turn-probe-v015.html` to Pages and research branches.
- Corrects the internal version identity to `0.1.5-lfm25-350m-webgpu-two-turn-probe`.
- Uses one model session for both turns and a new empty float16 KV/Conv cache for each full prompt.
- Synthetic phrase `青いカモメ` is introduced in turn 1. Turn 2 includes the exact turn-1 user prompt, the model's actual turn-1 answer as an assistant message, and asks for the phrase.
- Caps each turn at 24 tokens; records separate prompts, outputs, timings, actual message roles, total inference count, and exact phrase recall.
- Keeps URL-fragment recovery and the same no-Core/no-personal-storage boundary.
- Added static test `tests/zerochi-lfm25-webgpu-two-turn-probe-v015.test.mjs`.
- Initial research test run for the page/test source passed: 50266841113; final research run after page refinement passed: 50266976172.
- Pages deployment succeeded: run 50266965972 (https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/50266965972). Published Pages and research page copies match at blob SHA `2d03a42df7cfea1b78bf0c846b0da4a37dac1edb` (23,910 characters). Final research regression suite passed: run 50266976172 (https://github.com/yakyouoranami-cmd/trial0-device-probe/actions/runs/50266976172). Test file SHA `799137025db7d962e81ba0ef60c62ed6af001a39`.
- User device action is still required before two-turn behavior can be considered verified.


## Forced-reload caution and conservative v0.1.6 two-turn gate — 2026-12-18 JST

The user confirmed that the iPhone again appeared to force a reload after the successful 64-token single-turn run. The supplied report proves the 64-token inference completed and the ONNX session release succeeded before/at the stored completed checkpoint; `restoredFromUrl=true` proves the diagnostic URL-fragment report was restored. It does **not** identify the reload trigger or prove that it was an OS-initiated kill rather than another reload path.

Decision: do not ask the user to run the original v0.1.5 24-token-per-turn test unchanged. Instead stage a more conservative v0.1.6:
- 12 generated tokens maximum per turn, 24 total.
- Keep one model session and separate fresh per-turn KV/Conv caches.
- After turn 1, checkpoint the complete answer, update the visible result panel, and yield two animation frames before constructing/running turn 2.
- Keep URL-fragment checkpoints and restoration at every eight tokens and at the turn boundary / release.
- This reduces generation length and gives the browser a render opportunity between turns; it does **not** reduce the approximately 243.15 MiB model-weight/session memory footprint or prove that Safari reloads will stop.
- Same no-Core/no-personal-storage boundary.

Verification:
- Research full test suite passed: run 50267692911.
- GitHub Pages deployment succeeded: run 50267682571.
- Final v0.1.6 source SHA matches between Pages and research branches: `258be4f2dbc18c56a8d61e83e75085ad5466ac3e` (24,176 characters).
- Regression test SHA: `714eb5f9b21b5a1267c782fbbce839d2524c3baa`.
- Published filename: `trial0-lfm25-350m-webgpu-two-turn-probe-v016.html`.
- v0.1.5 remains available but is superseded as the recommended next device test.
- No iPhone execution of v0.1.6 has happened yet.

Next user gate: use the v0.1.6 filename from the installed PWA same-page navigation field. Run only once, keep Safari foreground, and stop rather than retrying immediately if abnormal heat or repeated rapid reloads occur. A successful run must record both inference passes, the second turn's exact passphrase result, and session release; a recovered interrupted checkpoint is useful evidence but is not a full two-turn pass.


## v0.1.6 actual iPhone result — 2026-12-18 JST

The user supplied the v0.1.6 report after running it in the installed iPhone PWA and explicitly reported that no forced reload occurred during this run.

Observed:
- Version identity: `0.1.6-lfm25-350m-webgpu-two-turn-probe`; iPhone 16/Safari 26.6, standalone PWA, online, secure context, Apple WebGPU adapter.
- Pinned LFM2.5-350M-ONNX revision `d11593f`, Q4F16; ONNX Runtime Web 1.31.1; Transformers.js 4.3.2.
- Model session creation: 38,642 ms.
- Turn 1: 50 prompt tokens, 4 generated tokens, output `覚えました`, 804 ms generation.
- Turn 2: 85 prompt tokens, 4 generated tokens, output `覚えました`, 687 ms generation.
- Total 8 generated tokens; average measured generation time 186 ms/token (~5.4 tokens/s); session release 10 ms; total test 41,093 ms.
- Both turns were complete and non-empty; status `success`, error null; one ONNX session reused and fresh cache initialized per turn.
- The second turn was supplied a three-message `user → assistant → user` sequence. The assistant message was the actual first-turn output; report field `historyContainsExactTurn1Answer=true`.
- Context recall did not pass: expected `青いカモメ`, but turn 2 returned `覚えました`; `contextRecallPassed=false`.
- User reported no forced reload this time. Report ended at `lastStage=completed`, `completedTurns=2`, and `sessionReleaseStatus=released`.
- All reported Core, personal identity, Vault, history, IndexedDB, Cache Storage, OPFS, local/session storage, Firebase, existing model cache, backup, avatar and Service Worker access/mutation flags were false.

Interpretation:
- The iPhone completed two consecutive LFM2.5 WebGPU generations and released the session without a reported forced reload in this run.
- Runtime and actual history-message construction passed; exact content recall did not.
- The report does not test whether the model can emit the passphrase when it is present in the immediate prompt. This leaves Japanese instruction/output ability versus history-use ability unresolved.
- The next diagnostic therefore adds a separate direct-answer control with the same synthetic passphrase, and records the rendered chat-template prompt text for each run. This is a diagnostic distinction, not a model-quality verdict.

## v0.1.7 direct-answer vs context-recall diagnostic — 2026-12-18 JST

Created isolated page `trial0-lfm25-350m-webgpu-context-diagnostic-v017.html` on Pages and research branches.

Design:
- Keep model/revision/runtime/quantization/WebGPU/cache dtype/greedy decoding unchanged.
- One model session, three bounded generations: (1) direct-answer control where the passphrase is in the current prompt; (2) first dialogue turn introducing it; (3) second dialogue turn asking for it using the actual user + assistant + user history.
- Each generation capped at 12 tokens; maximum aggregate is 36 tokens.
- Each call starts with a fresh empty KV/Conv cache; no previous cache is persisted or reused.
- Add a rendered chat-template prompt and a Boolean showing whether the expected passphrase actually appears in each rendered prompt.
- Score direct output and context recall independently; do not treat runtime success as content success.
- Preserve URL-fragment checkpoint recovery and two animation-frame yields between stages.
- Preserve the no-Core/no-identity/no-Vault/no-history-store/no-browser-persistent-storage boundary.
- Device execution remains pending. A total three-generation run is longer than v0.1.6 by one short generation, while model/session memory footprint remains effectively unchanged; keep the foreground and stop if unusual heat or reloads recur.

Source verification at publication:
- Pages and research copies of the v0.1.7 HTML were fetched and have identical blob SHA `47c676ba8815da5f4a1c36bc45f579b0e4054658` (26,216 characters).
- Regression test: `tests/zerochi-lfm25-context-diagnostic-v017.test.mjs`.
- Workflow: `.github/workflows/verify-zerochi-lfm25-context-diagnostic-v017.yml`.
- GitHub Actions run `50268978883` was created for the research-branch regression test; final result not yet verified at the time this note was written.
- Published filename: `trial0-lfm25-350m-webgpu-context-diagnostic-v017.html`.


### v0.1.7 static verification complete — 2026-12-18 JST

- GitHub Actions workflow run `50268978883` completed with conclusion `success`.
- The verify job completed checkout, Node 22 setup, and `node --test tests/zerochi-lfm25-context-diagnostic-v017.test.mjs` successfully.
- Fetched the published Pages-branch and research-branch v0.1.7 HTML after publication; both copies match exactly: blob SHA `47c676ba8815da5f4a1c36bc45f579b0e4054658`, 26,216 characters.
- Pages-branch page commit: `2be8a93b096aee1eea10f674dae9f4c25a2871b5`.
- Research-branch page commit: `863c467ac1898d04f55269378a24cd4e2f5297e2`.
- Actual iPhone execution of v0.1.7 is still pending. The available web page reader could not independently fetch the live GitHub Pages URL, so external endpoint availability is not claimed solely from that check; the exact source is present and identical on the two Git branches.
- User next action: from the already-installed v0.8.3 PWA's same-page filename navigation field, enter `trial0-lfm25-350m-webgpu-context-diagnostic-v017.html`; do not reinstall or clear site data. Run once with Wi-Fi and Safari foreground, then return the report JSON. If unusual heat or a reload recurs, stop rather than immediately retrying.


## Research-led method revision and tokenizer audit v0.1.8 — 2026-12-18 JST

The user asked to improve the process by researching fundamentals/implementation guidance before designing tests, and to continue work until a user device action is necessary. The prior workflow was revised from repeated model-load probes to staged, research-led validation.

### New source-level finding: tokenizer path requires an audit

Inspected the exact Transformers.js v4.3.2 source:
- `packages/transformers/src/tokenization_utils.js`, blob SHA `30fc58ea6e45e28468ae729d2b4afbca7e76c878`.
- `PreTrainedTokenizer.encode()` defaults `add_special_tokens=true`.
- `apply_chat_template(tokenize=true)` calls the internal tokenizer with `add_special_tokens=false`.
- `packages/transformers/src/env.js`, blob SHA `5b00064c3805417de7c615500587de32ec79e58f`, confirms browser model cache is enabled by default when Cache API exists; `useWasmCache` and `cacheKey='transformers-cache'` are separately exposed.

Pinned LFM2.5 `tokenizer_config.json` at revision `d11593fd9eb408e322667926656598896c2d5ff9` specifies BOS token `<|startoftext|>` and the chat template begins with `bos_token`.

The prior v0.1.6/v0.1.7 code used `apply_chat_template(tokenize:false)` followed by `tokenizer.encode(prompt)` with its default `add_special_tokens=true`. This may differ from the intended template tokenization. The Python model-card sample explicitly uses `add_special_tokens=false`, while the current browser snippet uses the default form. This discrepancy is not yet proof of an actual duplicate BOS because the pinned tokenizer backend/postprocessor must be inspected on-device. Do not interpret v0.1.6 history recall failure as model-only failure until the token sequence is audited.

### v0.1.7 hold

The v0.1.7 direct-answer/context-recall page and its static CI test were already published, but the user has not run it on iPhone. It is now **on hold** until v0.1.8 tokenizer audit is reviewed. Do not instruct the user to run v0.1.7.

### Lightweight tokenizer-only page v0.1.8

Created `trial0-lfm25-tokenizer-audit-v018.html` on both the Pages and research branches. It:
- Imports only Transformers.js 4.3.2 and loads the pinned tokenizer/config/template.
- Does not import ONNX Runtime, create an ONNX session, or request the 254,965,760-byte (~243.15 MiB) weight file.
- Compares `apply_chat_template(tokenize:true)`, manual `encode(add_special_tokens:false)`, and manual default `encode()`.
- Runs three prompt shapes: direct-answer control, turn 1, and representative `user → assistant → user` history.
- Reports rendered prompts, Token ID arrays, BOS token counts and exact equality.
- Disables Transformers.js browser Cache API for this audit and does not access Core, identity, Vault, conversation stores, IndexedDB, Cache Storage, OPFS, local/session storage, Firebase, backups, avatar or Service Worker.
- Keeps report recovery in the URL fragment only.

Publication and verification:
- Pages and research copies fetched after publication; identical blob SHA `5d75ca7b1260f671a2b1d9b66d9e8e12ff09dc2f` (13,518 characters).
- Static test: `tests/zerochi-lfm25-tokenizer-audit-v018.test.mjs`, blob SHA `ab295a21e5b28ec75869be1a9f1d174cf084247c`.
- Workflow: `.github/workflows/verify-zerochi-lfm25-tokenizer-audit-v018.yml`.
- GitHub Actions run `50270357216` completed successfully; verify job and `node --test` step succeeded.
- User has not yet run v0.1.8 on iPhone.

### Existing PWA same-install navigation verified

Inspected the installed PWA's v0.8.3 page source `trial0-pwa-model-install-v083.html`:
- Exact Pages source SHA `8d68de5d2930bfe14282360668cfcfd1ef12fa46`.
- It has the `nextFile` field and `navigate` button.
- It allows only filenames matching `^trial0-[a-z0-9-]+\.html$` and navigates to `https://yakyouoranami723-cmd.github.io/trial0-device-probe/` + the filename using `location.assign()`.
- v0.1.8 filename matches this existing rule. No PWA reinstall or index/SW/manifest/Core change is required.

### Research-led test-plan document

Created `ZEROCHI-LFM25-RESEARCH-AND-TEST-PLAN-20261218.md`. It captures:
- Safari 26/WebGPU evidence and the current ONNX Runtime platform-matrix discrepancy;
- tokenizer source mismatch and the v0.1.8 audit design;
- differences between HTTP cache, Transformers.js asset cache, ONNX weight cache, live ONNX session, per-generation KV cache and Core conversation memory;
- session reuse strategy;
- model-card sampler vs deterministic greedy diagnostic;
- a staged plan from tokenizer audit through corrected inference, same-session stability, read-only storage inventory, small disposable storage test, large model asset install, offline validation and eventual Core integration;
- explicit no-Core/no-Vault/no-existing-cache modification boundary.

Next user action: inside the existing installed v0.8.3 PWA, enter `trial0-lfm25-tokenizer-audit-v018.html` into its existing same-PWA filename navigation field, run once while online, and return the JSON report. This does not load the ONNX model weights.


## v0.1.8 iPhone tokenizer audit — confirmed BOS duplication — 2026-12-19 JST

User supplied iPhone report for `0.1.8-lfm25-tokenizer-audit`, status success.

Across direct-control, turn-1 and representative turn-2 prompt samples:
- Rendered template begins with one `<|startoftext|>` BOS marker.
- `apply_chat_template(tokenize:true)` and manual `encode(prompt,{add_special_tokens:false})` returned identical token IDs.
- Default `encode(prompt)` prepended one additional BOS: Token ID 1 appeared twice instead of once.
- Token counts: direct 35 canonical vs 36 default; turn 1 49 vs 50; turn 2 84 vs 85.
- All three rendered templates and canonical Token ID arrays decoded identically when special tokens were retained.
- Device timing: Transformers.js import 45 ms, tokenizer load 874 ms, total 936 ms.
- Safety: model weights not requested; ONNX Runtime not imported; no session created; no Cache Storage, IndexedDB, OPFS, local/session storage, Firebase, Core, identity, Vault, conversation history, backup, avatar or Service Worker access.
- This is direct device evidence that the v0.1.6/v0.1.7 manual default `tokenizer.encode(prompt)` path was one token longer for these prompt shapes. It likely contributed to generation behavior but is not proof that it alone caused the v0.1.6 recall failure.

### v0.1.9 corrected model inference page

Created `trial0-lfm25-350m-webgpu-canonical-token-input-v019.html`.

- Canonical token path uses `apply_chat_template(tokenize:true,return_tensor:false,return_dict:false)`.
- Before model weight download/session creation, checks 3 prompt shapes have exactly one BOS; canonical IDs equal manual `encode(renderedPrompt,{add_special_tokens:false})`; decoding with special tokens retained reproduces rendered template string. If checks fail, model session is not created.
- Actual turn 2 is checked again after inserting the real assistant answer from turn 1.
- One ONNX session, three generations (direct, turn 1, turn 2); fresh cache per prompt; max 8 tokens per generation, 24 total; greedy argmax retained to isolate tokenization correction from sampler changes.
- Same model/runtime/quantization and no-Core/no-personal-store boundary. URL-fragment result recovery preserved.
- iPhone run pending.

Verification:
- Pages/research HTML SHA both `1ecd5b50957a8d86d3827471c5717af21d9625f4`, 29,495 chars.
- Pages commit `3096fb5fc2b8bb3439970c1bcfe20cd03671c570`; research commit `aa24625fc836ac0a74cff15a5e5a5a504127cfdb`.
- Dedicated v0.1.9 static test passed in run `50471227405`.
- Full research suite passed in run `50471227409`.
- Pages deployment succeeded run `50471138895`.
- Initial test run `50471147205` failed only on a brittle static assertion expecting `inputIds: prepared.inputIds`; changed the assertion to the actual `const inputIds = prepared.inputIds`. No inference source change was required by this test repair.


## v0.1.9 canonical-token model test — iPhone result 2026-12-19

The user returned the full v0.1.9 report. Tokenizer preflight, WebGPU session creation and all three inference calls completed. Direct control matched `青いカモメ` exactly; turn 1 returned `覚えました`; turn 2 with the actual `user → assistant → user` history returned `覚えました` again, so context recall failed. Do not treat the mere presence of the passphrase in the rendered prompt as a recall pass.

Reported timings: model session creation 34,826 ms; total 36,293 ms; 14 generated tokens; generation total 682 ms; mean 49 ms/token; session release 3 ms. The adapter identified Apple WebGPU with shader-f16 and 1 GiB maxBufferSize.

The user reports a forced page reload after copying the JSON. The supplied report confirms completion and release before it was copied. Inspection of the v0.1.9 copy handler shows it only calls `navigator.clipboard.writeText`; no explicit reload or navigation is present there. Cause remains unknown. The report does not prove URL recovery occurred after reload.

Persistent-data safety flags all remained false: no Cache Storage, IndexedDB, OPFS, local/session storage, Firebase, Core, identity, Vault, chat history, existing model cache, backup, avatar or Service Worker modification.

## v0.2.0 model-card sampler comparison — created 2026-12-19

Created `trial0-lfm25-350m-webgpu-sampler-compare-v020.html` in both Pages and research branches. It keeps the v0.1.9 canonical tokenizer guard and model/runtime pins; reuses one ONNX session for direct control, turn 1, turn-2 greedy, and two turn-2 sampler runs with fixed seeds. The three turn-2 runs use exactly the same prepared Token ID array and independent fresh empty KV/Conv caches. Sampler parameters match the pinned model-card values (temperature 0.1, top-k 50, repetition penalty 1.05), and a fixed Mulberry32 PRNG provides repeatability. Per-generation cap is 8 tokens; total cap is 40. No persistent cache, Core, identity, Vault or existing Trial Zero data is accessed.

Page blob SHA on both branches: `74a0a07a524e312b53a8b84a4c0f60a7a15cb6b6`.
Research commit: `9e1363d8b1f60da305f2dbd78de2ba966ef04dad`.
Pages commit: `9674130239ae36c27fde5f1f6e10a2d5fb11f389`.
Added static test `tests/zerochi-lfm25-sampler-compare-v020.test.mjs` and workflow `.github/workflows/verify-zerochi-lfm25-sampler-compare-v020.yml`. Final verification: dedicated run `50472006866` completed successfully; full research-branch suite `50472006867` completed successfully. The Pages and research branch HTML blobs match at `74a0a07a524e312b53a8b84a4c0f60a7a15cb6b6`. Direct GitHub Pages endpoint access was not independently verified from the research environment; user-device launch remains pending.
