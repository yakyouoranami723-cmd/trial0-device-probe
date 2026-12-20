# Zerochi From-Scratch Lab — Current Status

Updated: 2026-12-20
Branch: zerochi-from-scratch-foundation-v0.1
Base: main
Status: iPhone-first research branch; main-thread WebGPU compute has passed on the user's iPhone. A consolidated one-run device survey now covers tokenizer/runtime, WebGPU kernels, quantization, tiny GPU training step, Worker GPU, WASM and storage tests. The integrated survey still requires one actual iPhone run.

## Work completed

### Primary mobile implementation
- zerochi-mobile-lab/index.html: phone-sized test interface and diagnostics.
- zerochi-mobile-lab/worker.js: pure JavaScript character-level MLP language model.
- Random initialization; no pretrained model weights.
- Training and validation examples built from a small synthetic dialogue corpus.
- Forward pass, softmax cross-entropy, manual backpropagation and SGD updates.
- Worker-based training in short event-loop chunks.
- Periodic checkpoint messages and restore/resume.
- Background visibility handler requests a pause.
- Separate IndexedDB database: zerochi-mobile-lab-v001.
- Storage estimate/persistence status and WebGPU adapter feature probe.
- Corpus size, line-count and vocabulary caps to protect the phone during the smoke test.

### From-scratch research foundation
- Project-owned byte-BPE tokenizer.
- Project-owned random-initialized causal Transformer.
- Next-token pretraining loop and checkpointing.
- Assistant-only supervised conversation fine-tuning.
- Chat/generation scripts, test cases, data manifest and research design.
- Optional Colab notebook retained as a reference, not the primary project path.

## Current mobile prototype scope

The mobile model is deliberately a small character-level MLP, not a Transformer or useful open-domain chatbot. It only verifies that a tiny neural language model can be initialized, trained, checkpointed, restored and sampled in the phone browser without downloading another model.

A falling training loss is not evidence of natural conversation. After the mobile runtime passes, the next work is a minimal causal Transformer and a carefully reviewed Japanese corpus.

## What has been verified and what remains

Verified on the user's iPhone:
- The tiny CPU JavaScript MLP performed two 400-step training runs, generated sample text, saved a checkpoint to the isolated lab IndexedDB and restored it after reload.
- The main-thread Safari WebGPU WGSL 2×3 × 3×2 compute probe passed with exact GPU readback and max absolute error 0.

Verified in GitHub Actions / Node tests only:
- Python from-scratch Transformer forward/loss/backward and generation-shape tests.
- Python byte-BPE round trips and training/data integrity gates.
- Browser byte-BPE port's Japanese round trips, manifest handling and chat target masking.
- Exact browser/Python tokenizer merge and token-ID parity on the same deterministic fixture.
- Existing conversation/specification/orchestrator tests and JavaScript syntax checks.

Still not verified on the user's iPhone:
- The new consolidated device-capability-survey.html has not yet been run.
- Larger model-shaped WebGPU kernels, workgroup comparisons, tiled matmul, FP16, packed INT8 and timestamp-query execution.
- DedicatedWorker WebGPU support and message/runtime behavior.
- WebGPU GELU, softmax, LayerNorm/RMSNorm, embedding gather, causal attention, and the tiny end-to-end linear-layer training step.
- GPU buffer upload/readback throughput; browser tokenizer throughput; WASM SIMD; CompressionStream and transfer tests; temporary test-origin IndexedDB/Cache Storage behavior.
- Full Transformer forward/backward parity, Adam updates, actual model training/inference, sustained performance, memory pressure, heat, battery, and OS background suspension.
- Useful Japanese dialogue quality, multi-turn continuity, factuality, and held-out conversation evaluation.

The 19,756-parameter CPU MLP remains a pipeline smoke test and is not a conversational model. The current Python Transformer remains a reference implementation, not an iPhone model runtime. No external corpus has been ingested into weights and no private Trial Zero chat history has been used.

No ONNX export or production integration has been completed. No code has been merged into main, and no production Pages setting has been changed.

## Safe deployment constraint

The current Trial Zero app is published from its existing site/origin. Do not switch that site's publishing branch or replace its entry point just to expose this experiment. The mobile lab must be previewed in a way that does not change the existing PWA identity or installed app. The existing lab source and Worker are in the same folder and must be served together over HTTPS.

## First iPhone test

Open the mobile lab preview on the iPhone, not the Colab notebook. Keep the page in the foreground, prepare the sample dialogue corpus, run the 400-step training, generate a continuation, then reload and restore the saved checkpoint.

Return:
- the copied diagnostic log;
- actual generated text;
- train and validation loss values;
- elapsed time and step count;
- whether backgrounding paused training;
- whether reload/restore worked.

Do not add private chat logs, personal details, or encrypted memory to the corpus.

## Existing production protection

This branch is separate from main. It has not changed:
- production PWA origin, identity marker, or Home Screen installation;
- v0.9.6 core;
- production IndexedDB database or AES-GCM key;
- production encrypted memories or conversation history;
- existing model caches;
- production Service Worker.

## Project decision

The smartphone is the target and primary test environment. Other devices may assist with code editing or research but do not define the runtime architecture and are not a substitute for iPhone validation. Python/Colab is an optional reference route only.


## First iPhone run received

The user completed two 400-step training sessions (800 steps total), generated several continuations and successfully restored the checkpoint after reload. The log confirms that the local JavaScript CPU Worker, IndexedDB save/restore, and WebGPU adapter detection worked in that test context. The generated Japanese remained incoherent, as expected for the 19,756-parameter character-level MLP trained on 16 short synthetic lines. See zerochi-mobile-lab/RESULT-20261220-IPHONE.md for exact results and the next plan.

One generation was empty. After inspecting the sampler, PAD and UNK control IDs were masked from generated output. This correction is not a Japanese-quality fix.


## Independent conversation-control prototype

A deterministic mobile conversation shell has been added:
- zerochi-mobile-lab/conversation.html
- zerochi-mobile-lab/dialogue-engine.js
- zerochi-mobile-lab/tests/dialogue-engine.test.cjs

It handles selected conversational acts and topic/follow-up state with authored Japanese templates. It is not an LLM and does not demonstrate open-domain language understanding. It is intentionally independent of the tiny learned model, so conversation flow can be evaluated without garbled generated text.


## Automated validation

GitHub Actions run 21 completed successfully on 2026-12-20:
- JavaScript Worker syntax passed.
- Mobile page inline-script syntax passed.
- Deterministic dialogue-engine behavior tests passed.
- Python reference modules compiled.
- Byte-BPE tokenizer round-trip smoke test passed.

This is source/CI validation on a GitHub runner, not an iPhone run. The previously received iPhone mobile-MLP run remains the only target-device evidence to date.


## Conversation/specification core v0.2 (2026-12-20)

Added and integrated:
- \`zerochi-mobile-lab/spec-core.js\`: model-independent identity, behavioral principles, evidence categories, memory-write contracts, search necessity rules, bounded self-experiment policy and the 12 Overdrive identifiers.
- \`zerochi-mobile-lab/dialogue-engine.js\` v0.2: bounded recent-turn context, assistant self-state questions, follow-up focus retention, and correction-first reinterpretation.
- Expanded Node regression tests for the exact user-reported conversation failure, topic repair, ordinary opinion follow-up, memory behavior and protected actions.
- \`conversation.html\` now loads the specification core before the dialogue manager.

Scope limits remain explicit: this is still deterministic JavaScript, not open-domain language understanding or a trained chat model. The policy evaluator does not activate network, storage, external-write or Overdrive capabilities. Recent turns and session notes remain in-memory only. No production PWA, main branch, Trial Zero encrypted vault or Home Screen identity was changed.

GitHub Actions run 36 passed on commit 7b79140c9bcae9de823e6b7da58e089b75e54235 (2026-12-20): mobile Worker syntax, embedded browser script syntax, specification/dialogue engine syntax, the exact self-state/correction regression sequence, false-positive guards, evidence-approval and action-boundary tests, Python reference compilation and byte-BPE tokenizer smoke test all succeeded. A new iPhone browser test is still required; CI is not device validation.


## Correction: canned conversation demo retired (2026-12-20)

The user tested the v0.2 conversation.html page and correctly observed that responses were generic and repetitive. Code inspection confirmed that dialogue-engine.js contained authored Japanese assistant reply strings and did not call any language model. The page showed "生成モデル: 未使用", but it was still presented as a chat test. This contradicted the project's no-template / natural-conversation goal. The page is now a deprecation notice; dialogue-engine.js is retained only as a deterministic regression fixture.

## Model-driven conversation path started (2026-12-20)

Added:
- zerochi-mobile-lab/conversation-orchestrator.js: builds role-based model requests from system policy, recent conversation history, runtime capability facts and limited focus hints. It contains no authored Japanese answer replies. It returns model_not_connected and no assistant text when no model adapter is available.
- zerochi-mobile-lab/conversation-orchestrator-test.html: iPhone-sized diagnostic UI showing what would be sent to the model; it does not pretend to be a functional chat.
- zerochi-mobile-lab/tests/conversation-orchestrator.test.cjs: tests the missing-model behavior, assistant self-state focus, user creator claims, opinion inputs, dialogue history and explicit model errors.
- The old conversation.html path now explains that it was a canned-response fixture and links to the new diagnostic.

Important limitation: the self-built model has not yet been connected to this orchestrator. The current 19,756-parameter character MLP remains a language-learning pipeline smoke test only; its output is not suitable for natural conversation. A capable from-scratch Japanese language model, trained and validated on a suitable corpus, is still the critical missing component. Do not describe the orchestrator as a working chatbot until a real generator is connected and tested on the iPhone.


GitHub Actions run 46 passed on commit 41a16d18a66d3e0e72210e12fc1134673ad5a4a0 (2026-12-20). It validates the model-input orchestrator syntax, no-template behavior when the model is missing, assistant-directed self-state focus, creator-relationship claims, opinion-context forwarding, role-based conversation history, explicit model-error handling, plus the existing mobile worker, legacy-fixture tests, Python compilation and tokenizer smoke test. This confirms code/contract behavior only. No natural-language generator is connected and no iPhone orchestration test has been run yet.


## Dataset and GPU research phase (2026-12-20)

Added:
- zerochi-from-scratch/prepare_chat_data.py: rights/provenance metadata gate, message validation, failed-translation filtering, exact conversation deduplication, and deterministic train/validation/test split by conversation-group ID.
- zerochi-from-scratch/data/CORPUS-RESEARCH.md: researched Japanese dialogue and language-corpus options, with licensing, translation, source-quality and scale caveats. No third-party dataset has been downloaded or added to weights.
- zerochi-from-scratch/train.py: document-level deterministic validation split now occurs before tokenizer fitting; the tokenizer sees training documents only. The script refuses to reuse training tokens as validation data.
- zerochi-from-scratch/finetune.py: SFT now requires distinct prepared train and validation files, provenance approvals, expected split metadata, and no identical conversation overlap. An empty validation set is an error, not silently replaced by training examples.
- New Python regression tests cover provenance, duplicate removal, deterministic group splits, train/validation separation and SFT input gates.
- zerochi-mobile-lab/webgpu-probe-worker.js and webgpu-compute-test.html: actual WGSL 2x3 × 3x2 GPU matrix multiply in a DedicatedWorker, readback and CPU result comparison. This is a compute capability probe, not model training or LLM inference.

Research result:
- WebKit documents WebGPU shipping in Safari 26 for iOS/iPadOS 26.
- WebGPU is specified for Worker contexts; MDN documents WorkerNavigator.gpu.
- Current ONNX Runtime Web compatibility table still lists WebGPU as unavailable in Safari on iOS. Therefore the new diagnostic uses direct WebGPU/WGSL rather than presuming ONNX Runtime Web can execute GPU kernels in this environment.
- The user's previously supplied device log showed an adapter was returned, but no actual compute shader had been submitted. This probe is the first code intended to test real GPU computation. It still requires an actual iPhone run.

Current limitation:
- A usable Japanese conversation model has not been trained.
- The current Python Transformer remains a small development/reference architecture; no pretrained weights are used.
- No new corpus is included and no private Trial Zero history is used.
- The GPU probe's result is unknown until the iPhone runs it.


## Japanese conversation dataset adapter and source audit (2026-12-20)

Added prepare_oasst1_ja.py:
- Reads a local JSON array or JSONL export; it does not download the 139 MB dataset itself.
- Reconstructs root-to-leaf conversation paths from message_id/parent_id/message_tree_id.
- Maps OASST prompter to user and assistant to assistant.
- Uses text_ja only; it never falls back to the source-language text field.
- Prunes failed-translation nodes and their descendants, skips orphaned/unsupported/empty rows, and only writes paths ending in an assistant turn.
- Caps message depth and paths per message tree, preserves message_tree_id as group_id so branches cannot leak across train/validation/test splits.
- Writes source file SHA-256 in its conversion report.
- Regression tests cover branching paths, failed-translation pruning, Japanese-only text and incomplete user-ending paths.

External source review:
- OpenAssistant/oasst1 and kunishou/oasst1-89k-ja dataset cards both currently declare Apache-2.0; the Japanese translation card shows 88,838 rows and a 139 MB JSON file and explicitly documents ng_translation. This is the first candidate for conversation SFT after sample inspection and exact revision pinning.
- The Multi-Relational Multi-Party Chat Corpus is now marked HOLD: its Hugging Face card says CC-BY-SA-4.0 but its dataset loading script declares CC BY-ND 4.0. No training use until clarified. The source also prohibits speaker identification and impersonation; personality/persona/demographic data is excluded from the project plan.

The data adapters and split guards are source-code tested only; no external corpus has been inserted into model weights. The OpenAssistant file has not yet been downloaded or ingested.


## Held-out conversation evaluation stage (2026-12-20)

Added eval_chat.py:
- Loads only from-scratch checkpoints, validates the tokenizer/model vocabulary match, and reads test.jsonl only when each row explicitly carries split=test and approved provenance metadata.
- Calculates assistant-target token NLL/perplexity on held-out windows, separately from training/validation metrics.
- Generates replies after the user turns, preserves earlier context within the configured context window, and writes generated/reference pairs to a local JSONL file for manual review.
- Does not perform gradients or update any weights; perplexity is explicitly not treated as a naturalness or dialogue-quality score.
- Added prompt-construction tests for role/history formatting and context-window trimming.

The pipeline now has distinct stages: corpus/source validation -> tree reconstruction -> train/validation/test grouping -> tokenizer fit on pretraining train documents only -> pretraining -> assistant-only SFT with separate train/validation files -> final held-out evaluation. No source dataset or private history has been trained yet.


## WebGPU diagnostic display correction (2026-12-20)

The first Safari preview URL was not verified end-to-end. The page source itself was valid HTML, but GitHub's normal raw-file endpoint serves HTML as text/plain; a browser then shows source text instead of rendering the page. This is a delivery/MIME problem, not a GPU failure.

The diagnostic page has therefore been simplified:
- The visible title, explanation, button, and result area render without relying on JavaScript or WebGPU.
- The GPU probe runs directly on the Safari main thread rather than requiring a separate DedicatedWorker script. This isolates basic GPU compute from WorkerNavigator.gpu support.
- The page is a single self-contained HTML file with inline WGSL and no external dependencies.
- If WebGPU is unavailable or a shader fails, the page remains visible and prints the exact environment/error information instead of appearing blank.
- The separate DedicatedWorker probe remains available as a later secondary experiment.

The corrected page's static display and main-thread WebGPU matrix computation have now both been verified by the user on iPhone Safari. The separate DedicatedWorker experiment remains unverified.


## Actual iPhone Safari WebGPU compute result (2026-12-20)

The user ran the corrected self-contained diagnostic page in Safari on iPhone and returned a successful result. Full environment and output are recorded in `zerochi-mobile-lab/RESULT-20261220-WEBGPU-MAIN-THREAD.md`.

Confirmed:
- Secure context and `navigator.gpu` were available on Safari's main thread.
- Adapter information identified Apple as vendor/architecture/device.
- `crossOriginIsolated` was false; this basic compute path did not require cross-origin isolation.
- A real WGSL compute shader multiplied a 2×3 matrix by a 3×2 matrix.
- GPU output readback exactly matched the expected CPU result `[58, 64, 139, 154]`; max absolute error was 0.
- The diagnostic reported 212 ms end-to-end for this tiny first run.

Interpretation and limits:
- This is verified WebGPU compute execution on the target iPhone Safari environment, not merely adapter detection.
- The 212 ms includes diagnostic overhead and is not an isolated GPU-kernel benchmark or evidence of GPU speedup.
- No Transformer forward/backward pass, training, or LLM inference has been tested.
- This result does not validate DedicatedWorker WebGPU, sustained throughput, thermal/battery behavior, or background execution.

Next gates:
1. Benchmark larger matrix sizes after warm-up; compare exact/tolerance-bounded outputs with a CPU reference and record repeated-run median/p95.
2. Implement small WebGPU tensor primitives needed by the from-scratch decoder (matmul, bias/elementwise ops, activation, normalization, softmax).
3. Compare a tiny deterministic decoder forward pass numerically against the existing Python reference.
4. Only after forward-pass parity, proceed to backpropagation and optimizer kernels.
5. Keep main-thread WebGPU as the known-good baseline; test Worker execution independently rather than assuming it works.

No production Trial Zero files, PWA identity, IndexedDB, encrypted memories, or model caches were changed. The work remains isolated on `zerochi-from-scratch-foundation-v0.1`.


## Model-shaped WebGPU matrix benchmark added (2026-12-20)

Added `zerochi-mobile-lab/webgpu-matrix-benchmark.html` as the next isolated iPhone test page.

It benchmarks five matrix shapes based on the current Python reference architecture (block size 64, embedding 96, 4 heads, FFN hidden width 384):
- QKV projection: [64,96] × [96,288]
- FFN up projection: [64,96] × [96,384]
- FFN down projection: [64,384] × [384,96]
- One-head attention score shape: [64,24] × [24,64]
- Scale comparison: [256,256] × [256,256]

Each shape uses deterministic generated inputs, two warm-up dispatches, five measured dispatches, GPU output readback, and CPU-reference comparison with explicit absolute/relative tolerance. It reports setup time, CPU reference time, queue-completion time per GPU dispatch estimate, errors and mismatch counts.

Important timing caveat: GPU timings measure queue submission through `onSubmittedWorkDone`; they include browser/queue overhead and exclude readback and CPU reference time. They are not pure GPU-core timings. The page does not load model weights or run a Transformer, training, or inference.

GitHub Actions run 99 passed on commit 4ef84c55ed01f441fbf317eecfb349962da9be14 (2026-12-20): all browser script syntax checks, existing mobile/spec/orchestrator checks, Python compilation, 29 Python regression tests, and tokenizer smoke test succeeded. This is code/CI validation only; the benchmark still requires a real iPhone Safari run.


## Consolidated iPhone survey and browser tokenizer (2026-12-20)

Added `zerochi-mobile-lab/device-capability-survey.html` as the one-run iPhone feasibility suite. It is designed to return one copyable JSON report and isolate individual failures rather than requiring a separate page and device run for every capability.

Supporting additions:
- `zerochi-mobile-lab/tokenizer.js`: browser byte-level BPE port using the same base byte IDs, special-token IDs and merge procedure as the Python research tokenizer. It supports training, encode/decode, chat role masking, and manifest serialization.
- `zerochi-mobile-lab/tests/tokenizer.test.cjs`: browser tokenizer round-trip, deterministic merges, manifest, role-mask and invalid-input tests.
- `zerochi-mobile-lab/tests/tokenizer-parity.test.cjs`: spawns the Python reference tokenizer and requires exact merge-list and token-ID parity with the browser port on the same Japanese fixture.
- `zerochi-mobile-lab/DEVICE-TEST-MATRIX.md`: evidence ledger, architecture decision gates and explicit boundaries between automated, device-only and manual tests.

The integrated survey checks:
- iPhone/Safari runtime facts, secure context, PWA display context, Worker/storage/stream APIs, storage estimates and SharedArrayBuffer/isolation status.
- Browser BPE token efficiency/performance on deterministic synthetic Japanese text, exact round-trip and manifest/chat-mask checks.
- WebAssembly scalar and SIMD operations; CompressionStream gzip round-trip; transferable ArrayBuffer behavior.
- Temporary IndexedDB checksum and Cache Storage round-trip with cleanup; no storage-persistence request.
- WebGPU main-thread adapter/features/limits, bounded buffer allocation and upload/readback, five Transformer-shaped matrix operations across supported workgroup sizes, tiled matrix multiply, GELU, softmax, LayerNorm/RMSNorm, embedding gather, small causal attention, FP16 when supported, packed INT8, optional timestamp queries.
- A tiny GPU linear layer training step with forward, MSE gradient, parameter gradients and SGD update, each compared to a CPU reference.
- Existing DedicatedWorker GPU compute probe and model/optimizer memory estimates.

The suite intentionally does not claim a complete Transformer layer, multi-head multi-layer backward pass, Adam, trained model inference or conversational quality. Those remain later gates. It cannot reliably measure actual iPhone temperature, battery consumption, app RAM or force OS background suspension; those require separate long-duration/manual device checks.

The suite is a separate preview origin. It must not be installed as a new PWA or confused with the production Trial Zero origin. Temporary test-origin storage is separate, and production identity, Service Worker, database, encryption keys, model caches and memories remain untouched.


## Follow-up fixes and full-block GPU test added after the first survey (2026-12-20)

The user's first consolidated iPhone report showed:
- Main-thread WebGPU worked, all 15 model-shaped matmul configurations passed, and the tiled matrix passed.
- DedicatedWorker WebGPU returned an exact matrix result.
- FP16 storage input with FP32 accumulation passed against its CPU reference; INT8 packed scalar arithmetic passed with 4× packed input bytes reduction and quantization error metrics.
- GELU, stable softmax, LayerNorm, RMSNorm, embedding gather, causal attention and standalone SGD update passed.
- The tiny GPU linear training step failed at WGSL compilation because the identifier target is reserved. It has been renamed to targetData.
- The IndexedDB write/read was performed, but the cleanup request was blocked because the readonly transaction's completion had not been awaited before closing. The read code now awaits transaction completion and uses a versionchange close handler; cleanup status is reported separately.
- The earlier gzip test used only a very repetitive string and reported a misleadingly high compression ratio. It now measures repeated text, FP32-like synthetic weight bytes, and INT8-like bytes separately.
- GPU matrix timing has been expanded to 3 batches of 32 dispatches, recording sample values and median.
- A new optional packed dot4I8 kernel uses the advertised WGSL packed_4x8_integer_dot_product extension; availability was present in the user's first report, but this new kernel is not yet device-verified.
- A complete one-TransformerBlock forward test is now added at sequence 64 / width 96 / 4 heads / head dimension 24 / FFN width 384. It checks each stage against a CPU reference with deterministic synthetic weights. This is not a full multi-layer decoder and does not test Transformer backpropagation.

GitHub Actions run #137 passed on 2026-12-20 for commit 18e24c44914f9a5ebe4d0e36a1086f8dbe75a842. Browser script syntax checks, Node tests (including browser/Python tokenizer parity), Python compilation, the Python regression suite, and tokenizer smoke test all succeeded. This is source/CI verification only; it does not execute Safari WGSL shaders. A fresh iPhone run is still required for the corrected GPU training shader, IndexedDB cleanup, packed dot4 kernel, and full-block forward parity.


## Consolidated iPhone survey — actual result and follow-up (2026-12-20)

The user successfully completed the consolidated device-capability-survey.html run on the target iPhone. The actual JSON report timestamp is 2026-12-20T12:18:44.330Z. It was run in a Safari 26.6 tab on iPhone / iOS 18_7, not the installed PWA or production Trial Zero origin (standalone=false; no service-worker controller; preview origin only).

Confirmed:
- Main-thread WebGPU worked on an Apple non-fallback adapter; 15/15 model-shaped matmul/workgroup parity checks passed; tiled 16x16 matmul passed.
- GPU primitive kernels passed for GELU, softmax, LayerNorm, RMSNorm, embedding gather, small causal attention, and SGD update.
- Tiny GPU linear-layer training step passed forward, MSE gradient, weight/bias gradients and updated parameter comparisons against CPU.
- FP16 storage-input kernel passed; packed INT8 and dot4I8Packed kernels passed. Quantization error is separate from kernel parity.
- DedicatedWorker WebGPU passed an exact small matrix multiply.
- WASM scalar and SIMD arithmetic passed; SharedArrayBuffer and WASM threads were unavailable in this context.
- Browser byte-BPE round trips/manifest succeeded on the tiny synthetic fixture; measured encode throughput was ~8,333 short texts/s, but tokens were not consistently fewer than code points.
- IndexedDB 512 KiB write/read/checksum/delete and Cache Storage temporary write/read/delete passed.
- Gzip round-trip passed, but synthetic FP32-like weights compressed only to 92.65%; synthetic INT8-like bytes expanded slightly to 100.28%. Do not assume gzip materially shrinks model weights.
- Storage quota estimate was ~41.2 GB with 22 bytes usage for the preview origin. This is not a RAM measurement; deviceMemory was unavailable.

The only failing primitive was transformerBlockForward, with WGSL error unresolved identifier p. Inspection found the GELU shader used p.dims.x without declaring the uniform at binding 2, while dispatch already supplied pGelu there. Fixed by adding the uniform declaration on commit 36416f3b884b0c9c3e7827c71c00ed6b617aa780. All four JavaScript source files passed syntax parsing afterward, but the corrected WGSL shader still requires a fresh iPhone run.

Next target-device gate: rerun the same consolidated survey once from the updated immutable preview URL, specifically confirm summary.transformerBlockForwardPassed === true and primitives.transformerBlockForward.status === "passed". Do not repeat prior individual primitive tests unless a regression occurs. After that, the next major device gate is multi-block decoder forward parity; later work is Transformer backward/Adam, end-to-end inference and sustained runtime behavior. Production PWA compatibility remains untested.


## Corrected consolidated iPhone survey — single-block Transformer forward confirmed (2026-12-20)

The user reran the immutable consolidated survey after the GELU WGSL uniform declaration fix. Report timestamp: 2026-12-20T12:21:32.602Z (21:21 JST). The run completed on iPhone / iOS 18_7 / Safari 26.6 in a browser tab served from the separate rawcdn.githack preview origin. It was not the installed Trial Zero PWA: standalone=false and no service-worker controller. No production storage, private conversations, or model files were read.

The previously failing `transformerBlockForward` now reports status=passed and passed=true. The overall summary now reports primitiveResultsPassed=true and transformerBlockForwardPassed=true. All ten pipeline stages passed with zero mismatches against the independent CPU reference:
1. LayerNorm 1
2. QKV projection
3. Causal multi-head attention
4. Attention output projection
5. Residual 1
6. LayerNorm 2
7. FFN up projection
8. GELU
9. FFN down projection
10. Final residual

Shape: sequence 64, width 96, four heads, head dimension 24, FFN hidden width 384, batch 1, evaluation mode with dropout disabled. Inputs and weights are deterministic synthetic values, not trained model parameters. Reported timings: CPU reference 14 ms, pipeline setup 17 ms, GPU dispatch wall 3 ms, readback 4 ms. This proves one block's forward computation and CPU parity only; it does not prove full multi-layer decoder inference, next-token generation, Transformer gradients, Adam, or chat quality.

The other major checks also passed again:
- 15/15 main-thread model-shaped matrix/workgroup cases and tiled 16x16 matmul.
- Tiny linear-layer MSE training step, including forward, weight/bias gradients, and SGD-updated weights/bias.
- FP16 storage with FP32 accumulation, packed INT8, and dot4I8Packed parity.
- DedicatedWorker small WebGPU matmul, WASM scalar/SIMD, IndexedDB 512 KiB write/read/hash/delete, Cache Storage write/read/delete, transferable ArrayBuffer, tokenizer round trip and manifest.
- Gzip round trips; synthetic FP32-like weights compress only to 92.65%, and synthetic INT8-like bytes expand slightly to 100.28%.

The device's default created WebGPU device limits remain the safe planning values from the report: maxBufferSize 256 MiB, maxStorageBufferBindingSize 128 MiB, maxComputeWorkgroupStorageSize 16 KiB, maximum 256 compute invocations per workgroup. Do not substitute higher adapter-advertised limits for the actual created device limits. The Worker subtest reports a small separate compute success and should not yet be used to infer the final model runtime limits or throughput.

The storage estimate reported 524,381 bytes used while the temporary 512 KiB IndexedDB payload was present; its cleanup subsequently reported deleted=true and blocked=false. This is not evidence of persistent payload remaining and is not a RAM measurement. Device memory is still not exposed by the browser.

### Updated decision and next gate

Direct WGSL is now confirmed on the target iPhone Safari context for a complete single TransformerBlock forward path, as well as supporting tensor primitives and a tiny linear-layer SGD step. The next engineering gate is a complete small decoder forward pass: token and positional embeddings -> multiple Transformer blocks -> final normalization -> vocabulary logits, each stage checked against an independent CPU reference. Then validate incremental decoding and KV-cache behavior. Transformer backward/Adam follows only after forward correctness is stable.

Still unverified: actual trained-model inference, multi-block decoder parity, Transformer backpropagation, Adam, sustained performance/thermal/battery behavior, background pause/resume, memory headroom, production PWA-origin compatibility, and useful Japanese multi-turn conversation quality. No external corpus has been trained into weights and no private Trial Zero history has been used.


## Next device gate prepared: full two-block decoder forward (2026-12-20)

After the corrected iPhone survey confirmed all ten stages of one TransformerBlock forward path, added a dedicated complete-decoder forward diagnostic:

- `zerochi-mobile-lab/decoder-forward.js`: shared deterministic fixture builder, CPU reference implementation, WGSL kernels, GPU pipeline and stage-by-stage readback.
- `zerochi-mobile-lab/decoder-forward-test.html`: one-button iPhone Safari test page.
- `zerochi-mobile-lab/tests/decoder-forward.test.cjs`: Node regression tests for deterministic initialization, stage accounting, finite logits, causal prefix invariance, comparison guards and safe dimension caps.
- GitHub Actions workflow updated to syntax-check the module and HTML inline script and execute the new Node tests.

The diagnostic composes token+position embeddings, two pre-norm Transformer blocks, final LayerNorm and vocabulary logits. The output head shares the token embedding weights, matching the Python ZerochiGPT implementation. Every intermediate buffer is copied to a staging buffer after its dispatch and compared to the independently calculated CPU result; the greedy next-token ID at every sequence position must match exactly.

Default test shape is sequence 16 / width 96 / 4 heads / FFN 384 / vocab 384 / 2 layers. All values are deterministic synthetic data. No trained model is imported; no weights are updated; no user conversations, corpus downloads or production Trial Zero storage are accessed.

The actual iPhone run is the next user-side gate. Open the immutable page URL for the commit that contains this diagnostic, press the run button once, and return the final JSON report. On success, the next technical gate is incremental decoding plus KV-cache parity. Transformer backpropagation/Adam is deferred until the full forward path and cache behavior are stable. Production PWA compatibility, background execution, sustained heat/battery behavior, actual trained-model inference and Japanese conversation quality remain separate later gates.


### Source and CPU regression validation for the full-decoder diagnostic

GitHub Actions run #152 (ID 50625022152) completed successfully on 2026-12-20 for commit 5ff5f71fdfbe50bca515650c0b29d5e43fe7e5ee. It passed JavaScript syntax checks (including the new GPU module and test page inline script), the new decoder CPU reference/causality tests, existing conversation and tokenizer tests, Python compilation, the Python regression suite, and tokenizer smoke test. It did not compile/execute WebGPU shaders in iPhone Safari; the target-device run remains outstanding.

The branch head after documentation updates is e204a53f74b0ba7dd60fc6637817c051f5b92440. Comparing it with main reports 186 commits ahead, zero behind; the 49 reported project files are additions on the isolated branch. Nothing has been merged into main or deployed to the production Trial Zero PWA.


## Actual iPhone result: full two-block decoder forward and logits passed (2026-12-20)

User-run report timestamp: 2026-12-20T12:33:36.170Z. Device: iPhone / iOS 18_7 / Safari 26.6, secure Safari tab, not standalone PWA; hardwareConcurrency=4. Apple WebGPU adapter. The page was served from the separate rawcdn.githack preview origin. No private conversations, trained model files or production Trial Zero storage were accessed.

The complete two-layer decoder-only Transformer forward passed on the iPhone GPU:
- Shape: sequence 16, width 96, heads 4, head dimension 24, FFN hidden 384, vocabulary 384, two layers, max sequence 64.
- 23/23 checkpoints passed: token+position embedding; ten internal outputs for each of two blocks; final LayerNorm; tied-output vocabulary logits.
- Every stage had zero mismatches against the independent CPU reference.
- Final logits had max absolute error 2.08616e-7.
- Greedy token ID parity was exact at all 16 positions: tokenIdMismatches=0; CPU and GPU next-token ID arrays were identical.
- Timings: CPU reference 14 ms, pipeline setup 164 ms, submitted GPU dispatch wall 6 ms, readback 3 ms.
- Created device limits: maxBufferSize 256 MiB, maxStorageBufferBindingSize 128 MiB, maxComputeInvocationsPerWorkgroup 256.

Interpretation: the iPhone preview context has now executed a full two-block synthetic decoder forward from token IDs through the vocabulary logits and selected the same greedy next-token IDs as the CPU reference. This is an important architecture/compute milestone. It does not establish trained-model quality, imported checkpoint compatibility, incremental/KV-cache generation, backpropagation, Adam, sustained thermal/battery behavior, PWA-origin compatibility, or useful Japanese dialogue. All weights and input tokens were synthetic.

Next gate: incremental token-by-token decoding with per-layer Key/Value caches, compared at each step against a fresh full-prefix CPU forward reference. Use a prompt plus short greedy continuation so generated GPU token IDs become subsequent inputs. Only after cache parity passes should longer context/performance and full training/optimizer integration be attempted.


## Next device gate prepared: autoregressive generation with per-layer KV cache (2026-12-20)

Added:
- `zerochi-mobile-lab/kv-cache-decode.js`: incremental CPU reference with independent per-layer K/V arrays; direct WGSL GPU token-step path; per-layer persistent key/value buffers; greedy next-token feedback into the next position; full-prefix CPU parity checks at every position.
- `zerochi-mobile-lab/kv-cache-test.html`: one-button iPhone Safari page with progress, environment metadata and copyable JSON report.
- `zerochi-mobile-lab/tests/kv-cache-decode.test.cjs`: CPU cache-vs-full-prefix parity, per-stage intermediate checks, per-layer isolation/causal prefix checks, vocabulary-bound checks and safe dimension caps.
- CI now syntax-checks the K/V module and page and runs its CPU regression suite.

Default device run: 12 total token positions, first 6 supplied prompt IDs and 6 greedy-generated continuation IDs; 2 layers, width 96, 4 heads, FFN width 384, vocabulary 384, max sequence 16. Every GPU token step writes the current layer's K and V into that layer's cache, attends over positions 0..current, computes final vocabulary logits, and selects a greedy token. That token becomes the next GPU input after the prompt boundary. At every position, GPU logits and greedy ID are compared with a fresh CPU full-prefix decoder pass. The module also checks the independently implemented CPU incremental cache recurrence against full-prefix CPU recomputation.

A source/CPU regression check initially caught that the new CPU cached reference used a GELU erf approximation without the required 1/sqrt(2) input scaling. This was corrected to match the already-verified full decoder reference. The test was expanded to compare all intermediate stages so future mismatches identify the exact layer/operator. GPU WGSL has not yet been run on iPhone for this new KV path.

Next required user-side action: open `kv-cache-test.html` on the iPhone Safari preview origin, run once, and return the JSON. Success gates: `passed=true`, `cpuCachedVsFullPrefix.passed=true`, 12 step entries, all `logitsParity.passed=true`, and all `greedyTokenMatch=true`. This is still deterministic synthetic input/weights and not trained-model quality, backpropagation/Adam, long-context speed, or production PWA validation.


## Actual iPhone result: autoregressive GPU decoding with persistent per-layer KV cache passed (2026-12-20)

User-run report timestamp: 2026-12-20T12:41:44.502Z (21:41:44 JST). Device context: iPhone / iOS 18_7 / Safari 26.6, secure context, Safari tab on the separate rawcdn.githack preview origin (standalone=false), visible page, hardwareConcurrency=4. Apple GPU adapter. This is not the installed Trial Zero PWA or production origin.

The complete two-layer synthetic decoder completed token-by-token greedy generation with persistent GPU K/V caches:
- Sequence=12, prompt length=6, generated continuation length=6; width=96, heads=4, FFN hidden=384, vocabulary=384, layers=2, max sequence=16.
- 12/12 GPU token steps completed. Every step's full vocabulary logits passed comparison with a fresh full-prefix CPU forward; zero mismatches at every step.
- GPU and CPU greedy next-token IDs matched exactly at all 12 positions.
- Maximum observed GPU-vs-CPU logits absolute error was 2.38419e-7 (step 11); all comparisons passed the 0.005 absolute / relative tolerance.
- Independent CPU incremental K/V recurrence matched a fresh full-prefix CPU forward at all 12 positions with max absolute error=0, max relative error=0, and zero mismatches.
- Two layer-local caches used 12,288 bytes per layer, 24,576 bytes total, and were updated once per token.
- Timings: pipeline/buffer setup 100 ms; total GPU-step wall time 39 ms; median per-step wall time 3 ms.
- Device limits: maxBufferSize 256 MiB; maxStorageBufferBindingSize 128 MiB; maxComputeInvocationsPerWorkgroup 256.

The generated continuation IDs were [204, 204, 204, 204, 204, 204]. This is expected to be treated as a synthetic-weight fixture output, not a language-quality result. No trained checkpoint was loaded, no training/backpropagation/Adam was run, and no external corpus or private Trial Zero history was used.

GitHub Actions run #174 / 50626397617 completed successfully on the branch, including K/V-cache CPU parity and causal tests, full-decoder reference tests, JavaScript syntax checks, Python compilation/regression tests and tokenizer smoke test. The CI run does not execute Safari WGSL; the above user-run iPhone report is the device evidence for the GPU cache path.

### Updated interpretation and next gate

The iPhone Safari preview context has now passed (1) full two-block decoder forward/logits, and (2) six-token autoregressive greedy continuation using persistent per-layer K/V caches. The core inference execution route is no longer only a collection of isolated primitives: its full synthetic forward and incremental cache recurrence have both run on-device and matched independent CPU references.

The next useful implementation milestone is an explicit, versioned checkpoint bridge from the existing Python ZerochiGPT training pipeline to browser-side typed-array weights, followed by a real parameter import test. The bridge must preserve tensor names, shapes, row-major layout, tokenizer manifest identity, model configuration, tied token/output embedding semantics, dtype, and checksums. First validate Python export/import round trips and CPU logits parity; then exercise those imported weights in the iPhone WebGPU forward/KV path. A randomly initialized or synthetic training checkpoint can test serialization and tensor-layout plumbing only; it must not be described as useful Japanese training. No real language corpus has yet been incorporated into model weights.

Still separate/unverified: trained-model Japanese quality, full Transformer backward/Adam on iPhone, long-context and sustained performance, memory headroom, thermal/battery behavior, OS background suspension, and installed production-PWA origin compatibility.


## Python checkpoint → browser/WebGPU bridge: source and CPU parity passed (2026-12-20)

Added a versioned FP32 little-endian \`.zcwb\` checkpoint format and import path:
- \`zerochi-from-scratch/export_webgpu.py\`: exports a project-owned ZerochiGPT PyTorch checkpoint plus its matching byte-BPE manifest.
- \`zerochi-mobile-lab/checkpoint-format.js\`: validates the package signature/schema, model configuration, tokenizer identity, tied embedding contract, exact tensor-name/shape set, contiguous offsets, and SHA-256 hashes before creating Float32Array views.
- PyTorch Linear matrices are transposed once from \`[out,in]\` to the browser decoder's \`[in,out]\` layout. Token/position embeddings and LayerNorm vectors keep their native row-major layout. The tied output head reuses the imported token embedding rather than duplicating a second output matrix.
- \`zerochi-mobile-lab/decoder-forward.js\` now accepts a validated caller-supplied fixture as well as its existing synthetic fixture.
- \`checkpoint-import-test.html\` provides a local-file picker and sends the imported tensors through the same iPhone WebGPU decoder forward pipeline. The selected file remains in page memory; the page does not upload it or read Trial Zero production storage.

Automated bridge verification passed in GitHub Actions run #176 / 50627411893 (2026-12-20):
- A deterministic random-initialized, untrained two-layer Python ZerochiGPT checkpoint was exported to \`.zcwb\`.
- The browser parser restored the tokenizer and every model tensor, verified per-tensor and payload SHA-256 values, and checked the tied-weight alias and parameter count.
- Browser CPU logits from the imported tensors matched Python logits on the exact same token IDs with maximum absolute error below 0.0002.
- Mutated payload bytes and invalid package signatures were correctly rejected.
- The existing mobile/decoder/KV tests and all 29 Python regression tests passed in the same workflow.
- A small checkpoint artifact (\`zerochi-webgpu-checkpoint-smoke\`, 49 KB package inside the Actions ZIP) was generated for the target-device test.

Important scope boundary: this CI fixture uses random initialization and zero training steps. It validates serialization, tensor orientation, tokenizer identity, CPU import and parity only. It is not evidence of trained Japanese language knowledge or conversational quality. The imported-weight **GPU run on the user's iPhone remains the next device gate**. Once that passes, the identical exporter can package a real training checkpoint without changing the browser loader.
