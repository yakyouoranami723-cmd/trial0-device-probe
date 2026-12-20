# Zerochi Mobile Lab v0.1

This is the primary test path for the from-scratch project. It is designed to run in the user's iPhone browser and uses no pretrained model, remote inference API, Python runtime, npm bundle, or third-party model download.

## What it is

A tiny character-level MLP language model with:
- random weight initialization;
- a 16-character context window;
- 12-dimensional token embeddings;
- a 48-unit hidden layer;
- manually implemented forward and backpropagation in JavaScript;
- next-character cross-entropy training;
- a Web Worker for computation;
- periodic local checkpoints in a separate IndexedDB database;
- restore and resume;
- pause request when the page becomes hidden.

It is not a Transformer, GPT-scale model, semantic chatbot, or finished Zerochi. Its purpose is to prove the complete mobile loop with the smallest possible footprint.

## Run requirements

- Serve index.html and worker.js from the same HTTPS origin.
- Open on the target iPhone in Safari or in a test web-app context.
- Do not add this page as a new Home Screen app. The experiment must not create a new PWA identity.
- The first run uses only embedded original sample dialogue pairs. Do not add personal information, private project records or user chat history.

The page directory is committed on the isolated development branch. The current GitHub Pages publishing configuration has not been changed, because switching the existing project's Pages source could replace the live Trial Zero site. A preview deployment must be arranged without altering the production entry point.

## Temporary iPhone preview

Development preview URL:

https://raw.githack.com/yakyouoranami723-cmd/trial0-device-probe/zerochi-from-scratch-foundation-v0.1/zerochi-mobile-lab/index.html

The preview is served by raw.githack, an independent third-party source-code preview service, not by GitHub Pages and not by the existing Trial Zero PWA. Its HTML confirmation screen must be acknowledged before the page opens. The page and its Worker are fetched from the same preview origin, so relative Worker loading can be tested there.

Use this only for a first Safari-on-iPhone technical smoke test:
- Do not add it to the Home Screen.
- Do not enter private or identifying information; keep the embedded synthetic corpus.
- The preview origin has a separate IndexedDB namespace from the production PWA. Its checkpoint will not appear in the existing Trial Zero installation.
- The service has no guaranteed uptime. If it fails to load, the source branch remains available and the production PWA is unchanged.

A later test inside the actual installed PWA requires exposing the mobile-lab folder under the existing production origin without changing its current app entry point, identity, or storage.

## Test procedure

1. Open index.html on the iPhone over HTTPS.
2. Confirm Worker and IndexedDB are available. WebGPU is only probed; the first model uses CPU JavaScript.
3. Select データを準備してモデルを初期化.
4. Select 学習開始（400ステップ） while keeping the page in the foreground.
5. Confirm that train loss and validation loss are displayed and checkpoints are periodically saved.
6. Wait for completion or test pause behavior by sending the page to the background.
7. Generate a continuation from the trained checkpoint.
8. Reload the page and select 保存モデルを読み込む. Verify the step count is restored.
9. Copy the log and report the actual generated text, loss values, elapsed time, whether the page was backgrounded, and whether the saved model restored.

## Important interpretation

A falling training loss does not prove natural Japanese or good conversation. This architecture only learns local character patterns from a tiny data sample. The next major step, only after this mobile gate passes, is a minimal causal Transformer whose memory, latency and storage costs are measured on the same iPhone.

## Storage and privacy

- The lab database is named zerochi-mobile-lab-v001.
- It does not open or modify trial0-zerochi-core-v090, the Trial Zero vault, identity keys, production caches or saved memories.
- IndexedDB is origin-scoped. A separate database name prevents application-level mixing, but it does not create a separate browser storage quota or eviction boundary. Keep this prototype checkpoint small.
- Persistent storage is requested only after the user presses the button.
- The page contains only original synthetic samples. The model checkpoint stores weights and character vocabulary, not prior user conversations.

## Limitations

- Current computation is CPU-only; WebGPU availability is detected but not used.
- If iOS suspends the page, no background training is promised. The app asks the worker to pause and saves checkpoints at regular intervals.
- A force-quit may interrupt the current short chunk; the last completed checkpoint should be restored on next open.
- Safari / PWA behavior must be validated on the actual device. A navigator.gpu object does not prove a given framework or model is compatible with its WebGPU implementation.


## Legacy deterministic dialogue fixture (deprecated)

The old conversation.html loaded dialogue-engine.js, which returns Japanese strings authored directly in source code. It is a canned-response test fixture, not a conversational AI. It has been retired from conversation-quality testing. Do not present its outputs as Zerochi's own generated answers. dialogue-engine.js remains only as a legacy rules fixture for regression testing.

## Model-driven conversation orchestration v0.1

- conversation-orchestrator.js composes policy, recent role-based dialogue history, runtime capability facts, and a small focus hint into a structured model request.
- It contains no authored assistant reply strings. It asks the language model to formulate natural, context-sensitive responses, address relationship claims, engage with opinions, and revise its interpretation after corrections.
- If no model adapter is connected, it returns model_not_connected with no assistant text. It does not substitute a canned response.
- conversation-orchestrator-test.html is a phone-sized diagnostic page that displays the request package. It is not a user-facing chat while the model is disconnected.
- conversation-orchestrator.test.cjs tests missing-model honesty, assistant-directed state questions, creator claims, opinion requests, history forwarding, and model failures.

Open the model-input diagnostic through HTTPS:
https://raw.githack.com/yakyouoranami723-cmd/trial0-device-probe/zerochi-from-scratch-foundation-v0.1/zerochi-mobile-lab/conversation-orchestrator-test.html

This still does not produce a natural conversation. The from-scratch language model must be trained to a useful level and connected through the generate(request) adapter. The current 19,756-parameter character MLP is only a pipeline smoke test and is not suitable as the response generator.


## Conversation control and specification core v0.2

The mobile conversation page now loads two independent modules:

- \`spec-core.js\`: a model-independent specification contract for identity, behavioral principles, evidence provenance, memory scopes, search policy, bounded experiments and the 12 previously selected Overdrive module identifiers.
- \`dialogue-engine.js\`: a deterministic dialogue-state manager. It keeps a bounded recent-turn window in page memory, tracks the current focus, identifies questions about the assistant's own operational state, and reinterprets explicit user corrections before generic fallback handling.

The specification core is a policy description and local permission evaluator, not a grant of real capabilities. It does not perform web searches, write to shared Raimei data, change permissions, activate Overdrive or edit the Trial Zero vault. OD planning is proposal-only. Sensitive and third-party information is not automatically promoted to shared knowledge. Shared knowledge is append-only and requires explicit approval and a source.

The conversation engine is still a small rules-based controller, not a trained language model. It cannot understand arbitrary Japanese reliably or answer open-domain factual questions. Session notes and recent turns remain volatile and disappear when the page is closed or reloaded. No long-term memory, encrypted vault, model training or external connection is used.

### v0.2 regression scenario

Open the mobile conversation preview and try this sequence:

1. \`こんにちは\`
2. \`調子どう？\`
3. \`君の調子について教えて欲しいな\`
4. \`どう思う？\`
5. \`いやそうじゃなくて、君の調子はどうかな？って。君のことを聞いているんだよ。\`

Expected behavior: turns 2–5 stay focused on the assistant's operational state. The assistant explains that it can respond in the current session but does not have human-like physical condition or feelings. It must not relabel the phrase 調子 as a new topic, ask for unrelated decision criteria, or fall into a generic fallback.

The automated Node tests also cover topic corrections, ordinary opinion requests, evidence classification, search necessity, memory-write boundaries, protected system controls and proposal-only Overdrive planning.


## No-template response-generation rule

The intended Zerochi conversation path must not be implemented as a growing bank of authored Japanese answer templates. Program code may handle permissions, routing hints, memory boundaries and structured state, but the language model must generate the actual answer from the user's full message and relevant dialogue history. A missing or failed model must be surfaced as a real failure, not hidden behind a canned fallback. This was added after the previous conversation.html incorrectly presented a rules/template fixture as the chat test.


## Consolidated iPhone capability survey

Use `device-capability-survey.html` for the next target-device run. It consolidates tests that were previously spread across separate pages into one run button and one copyable JSON report. The page loads the sibling `tokenizer.js` browser implementation and, for the DedicatedWorker GPU stage, the existing `webgpu-probe-worker.js`.

The survey includes:
- Browser/runtime facts, standalone display mode, secure context, Worker/storage/stream API availability and storage estimate.
- Browser byte-BPE train/encode/decode timings, Japanese sample token counts, manifest restore and assistant-target mask check.
- WebAssembly scalar and SIMD execution, compression round trip, transferable ArrayBuffer check.
- Temporary IndexedDB and Cache Storage write/read/checksum/delete tests.
- Main-thread WebGPU adapter features/limits, buffer allocation and transfer sizes, model-shaped matrix kernels under several workgroup sizes, tiled matrix candidate, GELU, stable softmax, LayerNorm/RMSNorm, embedding gather, small causal attention, FP16 (when supported), packed INT8, timestamp query (when supported), and a complete tiny linear-layer forward/gradient/SGD step.
- DedicatedWorker WebGPU probe and rough parameter/weight/optimizer memory estimates.

Everything uses deterministic synthetic inputs. The tests do not load model weights, external datasets, personal conversations or production Trial Zero storage. Temporary test-origin IndexedDB and Cache Storage entries are deleted after the test. The suite does not call `navigator.storage.persist()`.

Open it over HTTPS in Safari on the target iPhone:
https://rawcdn.githack.com/yakyouoranami723-cmd/trial0-device-probe/zerochi-from-scratch-foundation-v0.1/zerochi-mobile-lab/device-capability-survey.html

Copy the final JSON report and retain it with the test date and whether the page was opened in a Safari tab or an installed web-app context. This third-party preview origin is not the production Trial Zero origin; do not add it to the Home Screen or enter private data.

### What the survey does not establish

It does not run the complete decoder-only Transformer, multi-head multi-layer backpropagation, Adam training, trained-model inference, or Japanese dialogue-quality evaluation. It is a capability and feasibility sweep used to choose which implementation paths deserve the next engineering effort. Background suspension, sustained thermal/battery behavior and production-origin PWA compatibility remain separate checks.

### Runtime decision note

A real WGSL compute shader has already passed on the user's iPhone Safari main thread with exact readback for the 2×3 by 3×2 matrix probe. This establishes basic WebGPU compute availability in that context, not ONNX Runtime Web's WebGPU execution provider. The current ONNX Runtime Web compatibility table lists WebAssembly CPU for iOS Safari but marks WebGPU as unsupported there; therefore direct WGSL and WASM/CPU are being tested as separate paths rather than treating them as interchangeable.


## Expanded full-block and quantized-kernel diagnostics

The consolidated survey now includes one complete single-block Transformer forward parity test using the current reference shape (sequence 64, embedding 96, four attention heads, FFN width 384). It checks every intermediate against a CPU reference: both LayerNorms, QKV projection, causal multi-head attention, attention output projection, residual path, FFN up projection, GELU, FFN down projection, and final residual. The test uses synthetic weights/inputs and evaluation-mode behavior (dropout disabled); it does not load the Python checkpoint or a trained model.

The quantization tests also include a packed signed-INT8 path and, where the WGSL language feature is available, a separate dot4I8Packed kernel. FP16 output reports its parity against CPU with FP16-rounded inputs separately from quantization error against original FP32 inputs. Matrix benchmarks use three batches of 32 dispatches to improve timing resolution; queue wall times still include browser/queue overhead.

The latest fix renames a WGSL variable that used the reserved word target, which caused the first survey's tiny GPU training-step shader compile error. The IndexedDB probe now waits for its read transaction to complete before closing and deleting, and reports read/write verification separately from cleanup status. These corrections require a fresh iPhone survey run; CI cannot execute the Safari GPU shaders.


## Full decoder forward GPU diagnostic (next iPhone gate)

The single-block forward path has passed on the iPhone Safari preview context. The next isolated diagnostic composes the actual decoder-shaped path used by the from-scratch Python architecture:

- Token embedding + positional embedding
- Two pre-norm Transformer blocks (QKV projection, causal multi-head attention, attention projection, residual, LayerNorm, FFN up, GELU, FFN down, residual)
- Final LayerNorm
- Vocabulary projection with tied token embedding/output-head weights
- Vocabulary logits and greedy next-token ID comparison

Open `decoder-forward-test.html` over HTTPS on the target iPhone. Keep it in the foreground and press the single run button. The page loads `decoder-forward.js` from the same directory. It uses a 16-token synthetic sequence, width 96, four heads, FFN width 384, vocabulary 384 and two layers. Every intermediate stage is copied out of GPU buffers and compared with an independent JavaScript CPU reference; the final greedy token IDs must also match exactly.

The test is a forward-only architecture and execution check. It does not load a trained checkpoint, download weights or datasets, train parameters, use the production PWA origin, access private history, or save results. It does not establish KV-cache/incremental decoding, backpropagation, Adam, sustained thermal/battery behavior, or Japanese response quality.

Node regression tests cover deterministic fixtures, full CPU stage shapes and finite logits, causal invariance to a future-token change, numeric comparison guards, and safe dimension caps. GitHub Actions validates syntax and these CPU-side tests; it cannot execute Safari WGSL. The next step after a successful iPhone run is to validate incremental token decoding and KV-cache behavior before implementing Transformer backward/Adam.


## iPhone result: two-block decoder forward passed

On 2026-12-20 at 12:33:36Z, the user completed the dedicated decoder-forward iPhone Safari test. All 23 stage comparisons passed; final vocabulary logits differed from the CPU reference by at most 2.08616e-7, and greedy next-token IDs matched at all 16 positions. Reported dispatch wall was 6 ms, with 164 ms pipeline/setup and 3 ms readback. The test used deterministic synthetic weights/inputs on a separate Safari preview origin, not the installed PWA or trained weights.

The next gate is incremental decoding with per-layer Key/Value cache and a short generated greedy continuation, compared step-by-step with a fresh CPU full-prefix reference.


## Incremental KV-cache generation diagnostic

Open `kv-cache-test.html` on the target iPhone Safari. It runs a short autoregressive greedy continuation with a persistent K/V cache for each of two layers. The first six token IDs are a deterministic prompt. The next six IDs are selected by GPU argmax and fed back as the next inputs, so this is not just a fixed input replay.

At each position:
- Write the new token's Key and Value vectors to that layer's cache.
- Compute causal attention over the cache prefix.
- Complete that token's two-block forward path and vocabulary logits.
- Compare GPU logits with a fresh full-prefix CPU reference and require the greedy token ID to match exactly.
- Feed the GPU-selected ID into the next position after the prompt.

The page uses only deterministic synthetic weights and token IDs. It does not import trained weights, download a corpus, use a remote inference API, access user conversations, write checkpoints or touch the production PWA. It includes a copyable JSON report.

The CPU incremental-cache reference and intermediate parity regression tests are in `tests/kv-cache-decode.test.cjs`. CI can test the CPU reference and JavaScript syntax, but cannot compile/run Safari WebGPU kernels. The first iPhone execution is therefore still required before treating GPU KV-cache decoding as validated.
