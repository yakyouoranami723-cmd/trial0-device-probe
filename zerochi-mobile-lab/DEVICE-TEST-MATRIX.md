# Zerochi iPhone Capability and Feasibility Test Matrix

Updated: 2026-12-20
Branch: zerochi-from-scratch-foundation-v0.1
Purpose: consolidate the scattered tests into one evidence ledger and make the next device run answer as many architecture questions as practical. This document distinguishes already-observed results, source/CI checks, and tests that still require the real iPhone.

## 1. Existing evidence — do not repeat unless regression occurs

| Area | Evidence already collected | Status / meaning |
|---|---|---|
| iPhone JS Worker | 400-step + 400-step character MLP run, 800 total update steps | Passed on target device |
| CPU training loop | Weights changed and train/validation loss decreased; validation loss 4.804 | Proves a tiny training loop, not useful language capability |
| CPU generation | Several short generations around 0–7 ms; output incoherent, one empty sample before PAD/UNK sampler correction | Pipeline only; architecture/data are inadequate |
| IndexedDB | Checkpoint saved and restored at step 800 after reload | Basic write/read persistence passed; durable persistence is not guaranteed |
| Storage persistence | `navigator.storage.persist()` returned false on three user-initiated requests | Best-effort origin storage; do not repeat this prompt/request |
| Main-thread WebGPU | Actual WGSL 2×3 by 3×2 matrix multiply, GPU readback exactly [58,64,139,154], max error 0 | Real iPhone Safari compute passed |
| WebGPU DedicatedWorker | `webgpu-probe-worker.js` exists and has a real compute test | Not yet run by user |
| Model-shaped matmul | Five Transformer-shaped matrices; 4×4, 8×8, 16×16 and tiled-kernel candidates are now in the consolidated page | CI checked; comprehensive iPhone run pending |
| Python Transformer | Forward, finite loss, backward gradient, and generation shape tests | CI only; Python reference, not iPhone runtime |
| Byte-BPE | Python tokenizer plus browser-side JS port; exact merges/token-ID parity regression test | Node/CI passed; iPhone throughput measurement pending |
| Dataset integrity | Provenance, group split, deduplication, failed-translation filtering and train/validation/test separation checks | CI only; no external corpus ingested |
| Conversation contract | Orchestrator, missing-model honesty, dialogue context, memory/action restrictions | Node regression tests only; not a trained conversational model |

## 2. One-run iPhone suite

Use `zerochi-mobile-lab/device-capability-survey.html`. It is now implemented as a one-button suite with live progress, per-test failure isolation, and one copyable JSON report. The browser tokenizer is loaded from the sibling tokenizer.js; the optional DedicatedWorker GPU stage loads the existing webgpu-probe-worker.js. All inputs are deterministic synthetic data. It does not fetch model weights, use private data, touch production storage, or request storage-persistence privileges. The HTML and JavaScript are syntax-checked in CI; actual GPU shader execution still requires the iPhone run.

### A. Runtime and platform
- Exact user agent, iOS/Safari tokens, secure context, standalone-PWA display mode, service-worker control, page visibility.
- Worker, DedicatedWorker, IndexedDB, Cache Storage, CompressionStream/DecompressionStream, Streams, transferable ArrayBuffer, SharedArrayBuffer, cross-origin isolation.
- WebAssembly scalar execution and actual SIMD vector arithmetic execution (support and output are reported separately).
- Storage quota/usage estimate and persistent-state read only (`persisted()`, never call `persist()` again).

### B. WebGPU capability
- Main-thread WebGPU and adapter acquisition.
- Adapter info (best-effort; browser may intentionally reduce identifying detail), advertised features, WGSL language extensions, all exposed adapter limits.
- Device creation, actual shader compile/pipeline/dispatch/readback, validation error scopes, device-lost status.
- Actual shader-f16 kernel only when `shader-f16` is advertised and can be enabled.
- Timestamp-query feature support; actual timestamp query only when support and implementation are confirmed. Queue wall-time remains the portable timing baseline.
- Safe buffer-allocation ladder: 1, 4, and 16 MiB, sequential creation and immediate release.
- Bounded GPU upload/readback checks at 1, 4, and 8 MiB with SHA-256 readback verification and throughput estimates.
- Main-thread versus DedicatedWorker GPU compute.

### C. Model-shaped performance and numerical parity
- QKV: [64,96] × [96,288].
- FFN up: [64,96] × [96,384].
- FFN down: [64,384] × [384,96].
- One-head attention score: [64,24] × [24,64].
- Scale case: [256,256] × [256,256].
- Compare workgroup sizes 4×4, 8×8, 16×16 when within device limits; include a tiled shared-memory candidate when supported.
- Matrix kernels use one warm-up and three measured batches of 32 dispatches each; report the median batch wall time, sample values and estimated time per dispatch. This improves timer resolution but still includes browser/queue overhead; it is not a pure GPU-core timer.
- Check each GPU output against deterministic CPU reference with absolute and relative error and mismatch count.

### D. Transformer primitives
- Embedding lookup/gather.
- GELU activation.
- Stable row-wise softmax.
- LayerNorm (the current Python reference uses it) and RMSNorm (a candidate alternative).
- Causal self-attention forward on a small deterministic single-head fixture.
- FP16 storage/input matmul with FP32 accumulation and numerical comparison, only when shader-f16 is available and enabled. This does not benchmark general FP16 ALU throughput.
- A complete single TransformerBlock forward test at sequence 64 / width 96 / 4 heads / head dimension 24 / FFN width 384, including LayerNorm, QKV, causal multi-head attention, attention projection, residuals, FFN up, GELU and FFN down. Every intermediate is compared against a CPU reference.
- A one-step tiny linear-layer training path computes forward output, MSE gradient, weight/bias gradients and SGD update on GPU, and compares each against CPU reference.
- A packed signed-INT8 matrix kernel reports kernel parity, quantization error versus FP32 and theoretical input-weight size reduction. A separate kernel exercises the WGSL packed dot4I8 feature when advertised.
- FP16 reports kernel parity against CPU using FP16-rounded inputs and quantization error against original FP32 inputs.
- These are primitive/one-block feasibility tests, not proof that a complete multi-layer decoder, Transformer backward pass, or Adam optimizer has been ported.

### E. Training feasibility
- One tiny linear layer's forward, MSE-derived gradient, weight/bias gradients, and SGD update on GPU, compared against CPU reference.
- This is a training-kernel feasibility test, not Transformer backpropagation. A complete Transformer backward pass and Adam optimizer remain later engineering milestones.
- Record CPU and GPU times separately and make no assumption GPU must win at small sizes.

### F. Storage and model-loading primitives
- Temporary IndexedDB write/read/checksum/delete with a small synthetic payload; use a uniquely named temporary database and delete it afterward.
- Small Cache Storage write/read/delete if available; never touch the production cache.
- Buffer upload and readback throughput for bounded payload sizes is included in the one-run suite.
- Report quota, but do not infer usable RAM from storage quota.
- Calculate parameter, checkpoint, FP32 training-state and rough activation-memory estimates for several model sizes.

## 3. Separate manual checks — cannot honestly be automated in one click

- Backgrounding/foregrounding the page and confirming the existing CPU Worker pause/checkpoint behavior. iOS may suspend pages; an ordinary web page cannot force or reliably simulate OS suspension.
- Reopen after a normal close and verify only the test origin's temporary IndexedDB behavior. The previous step-800 restore is already evidence; only repeat after an architecture/storage change.
- Run the survey both in Safari tab and the actual installed PWA origin when the lab is safely available there. A third-party preview origin is not equivalent to the production PWA origin.
- Observe whether the phone becomes noticeably warm during the bounded survey. Browser APIs do not provide a trustworthy iPhone battery/temperature/thermal-state measurement for this app; do not claim that they do.
- Real language quality requires a trained model, held-out Japanese conversations, blind human review, and multi-turn tests. Synthetic micro-corpus loss cannot answer that question.

## 4. Architecture choices to decide only after measurements

| Choice | Candidate evidence | Decision gate |
|---|---|---|
| Direct WGSL vs ONNX Runtime Web | Safari main-thread WGSL passed; official ONNX Runtime support table currently lists iOS Safari WebGPU as unsupported | Preserve direct WGSL prototype; verify ONNX/WASM separately before choosing runtime |
| Main-thread vs Worker GPU | Main-thread compute passed; DedicatedWorker code exists | Use Worker only if actual Worker GPU test passes and messaging/latency benefits justify it |
| FP32 vs FP16 | FP32 compute passed; shader-f16 still unmeasured | Require feature plus actual numerical test; keep FP32 fallback |
| GPU vs CPU/WASM | Tiny JS CPU training passed; no GPU model kernel timing yet | Compare complete operations, not just API availability |
| LayerNorm vs RMSNorm | Python reference currently uses LayerNorm | Treat RMSNorm as optional architecture candidate; compare numerical correctness and measured speed |
| BPE vs character/byte tokenization | Python byte-BPE implemented and tested; no iPhone tokenizer benchmark | Measure token efficiency on rights-cleared Japanese data and browser encode/decode throughput |
| Context/model size | Current reference is block 64 / 2 layers / 4 heads / width 96 | Use parameter + activation estimates and measured memory/latency before scaling |
| On-device training vs on-device inference only | CPU micro-training proved possible; GPU training untested | Full gradient/backprop and thermal/memory measurements decide whether training belongs on device |
| Local persistence vs encrypted backup | IndexedDB restore worked, but persistent grant was denied | Assume eviction is possible; design checkpoint recovery and separate encrypted backup policy |

## 5. Known limits and interpretation rules

- `navigator.gpu` or an adapter alone is not proof of useful compute; the project has now passed a real main-thread compute/readback test.
- Adapter limit values may be privacy-rounded tiers rather than exact hardware maximums. Treat them as browser-exposed limits, not hardware specifications.
- Optional WebGPU features must be checked on the adapter and explicitly enabled on the device before use. Do not assume every advertised extension is enabled automatically.
- `WorkerNavigator.gpu` is specified for Worker contexts, but availability is browser-dependent; test it directly on the target Safari.
- `timestamp-query` can expose more precise timings but is optional and privacy-constrained. Do not make it a hard runtime requirement.
- A one-run benchmark is a snapshot, not a thermal or battery endurance test.
- Do not replace or modify production Trial Zero's origin, identity marker, service worker, IndexedDB database, encryption keys, cached weights or memories for this research.


## 6. Additional tests now implemented in the integrated page

The following tests were added after the first matrix draft. They are included in the same single-run report:

- Browser-side byte-BPE training/encode/decode/manifest restore on a small synthetic Japanese fixture; report code points, UTF-8 bytes, token count, encode/decode timings and role/loss-mask integrity.
- Node regression tests that require the browser JS tokenizer's learned merges and encoded token IDs to match the Python reference tokenizer exactly on the same fixture.
- WebAssembly scalar arithmetic and SIMD vector arithmetic, not just feature/API presence.
- Gzip CompressionStream/DecompressionStream round trip.
- Transferable ArrayBuffer detachment and receiver-content check.
- Temporary IndexedDB SHA-256 write/read/delete and Cache Storage write/read/delete.
- FP16-storage input matmul with FP32 accumulation, only if shader-f16 can be requested and enabled.
- Packed signed-INT8 matrix multiplication with FP32 output, CPU parity, quantization error versus FP32, and theoretical storage reduction.
- Tiny complete linear-layer training step: forward -> MSE-derived output gradient -> weight/bias gradients -> SGD update, with each result compared to CPU.
- Optional timestamp-query execution, only if the feature is advertised and successfully enabled.
- Low-power adapter request alongside the high-performance request; neither is assumed to mean a guaranteed physical hardware selection.

## 7. Explicitly not measured by this one-run survey

- Complete Transformer-layer or full decoder numerical parity against model.py; multi-head and multi-layer backward pass; Adam update; gradient checkpointing.
- Performance of actual trained model weights or actual inference-token generation on GPU.
- Real model download/deserialize/load-time and end-to-end checkpoint migration.
- Reliable iOS background execution, thermal throttling over minutes, battery drain, true app RAM, or actual flash/storage endurance.
- PWA-installed production-origin behavior. The preview origin is separate and must not be conflated with the existing Trial Zero installation.
- Full Japanese conversational quality, factuality, multi-turn instruction following, or contamination/memorization testing. These require a trained model and held-out reviewed conversations.

These are deliberately kept as separate later gates because a short safe diagnostic cannot honestly simulate the OS lifecycle or establish language quality.


## 8. Latest additions after the first iPhone survey run

- The first returned run exposed a WGSL compile error in the tiny GPU training step because the identifier target is a WGSL reserved word. The buffer variable was renamed to targetData; this source-level diagnosis needs a fresh iPhone run to confirm the full step.
- The IndexedDB read path now waits for the readonly transaction complete event before closing the connection and requesting deletion. The test records successful write/read/checksum separately from any cleanup block rather than classifying the data test as failed solely because deletion is blocked. A per-run unique database name and versionchange close handler are used.
- The GPU matrix benchmark now runs 32 dispatches in each of three measured batches and reports all samples plus the median. CPU reference remains a single-run timing in this suite; do not treat the CPU/GPU ratio as a final performance verdict.
- Gzip tests now use repeated text, synthetic FP32-like weight bytes and synthetic INT8-like weight bytes. The earlier highly compressible repeated-string ratio must not be used as an estimate for model weight compression.
- INT8 includes an additional dot4I8Packed path when the WGSL language extension is available. The earlier user report showed the extension advertised, but this new kernel still requires a fresh device run.
- One full single-block forward parity test is added for sequence 64 and the current reference shape. It is a single TransformerBlock in evaluation mode, not multi-layer full-model inference or backpropagation.


## 9. Actual consolidated iPhone survey result (2026-12-20)

User-run report timestamp: 2026-12-20T12:18:44.330Z. This is a Safari 26.6 tab on iPhone / iOS 18_7, not the installed Trial Zero PWA (standalone=false, navigatorStandalone=false, no service-worker controller). Secure context=true; hardwareConcurrency=4; deviceMemory is not exposed; crossOriginIsolated=false and SharedArrayBuffer unavailable. Do not generalize this third-party preview-origin result to the production PWA origin.

Confirmed on the actual iPhone:
- Main-thread WebGPU completed on an Apple non-fallback adapter. The device was created with shader-f16 and timestamp-query enabled. Use the returned deviceLimits for this requested device: maxBufferSize 256 MiB; maxStorageBufferBindingSize 128 MiB; maxComputeWorkgroupStorageSize 16 KiB; maxComputeInvocationsPerWorkgroup 256; compute workgroup X/Y maxima 256. Adapter-advertised maximums are higher and must not be substituted for device limits.
- All 15 model-shaped matrix/workgroup cases passed CPU parity; tiled 16x16 matrix case passed. The 256x256 scale case reported 22 ms/32 dispatches for 8x8, 18 ms/32 for 16x16, and 14 ms/32 for tiled; these are queue-completion wall measurements, not pure kernel timings and only a short run.
- GELU, stable softmax, LayerNorm, RMSNorm, embedding gather, small causal attention, and standalone SGD update passed. The tiny GPU linear-layer MSE training step also passed forward, weight/bias gradients and updated parameters against CPU reference (GPU dispatch wall 2 ms; pipeline setup 207 ms). This does not establish Transformer backpropagation or Adam.
- FP16 storage input + FP32 accumulation passed CPU parity. Packed INT8 and the optional dot4I8Packed WGSL kernel both passed CPU parity; packed inputs were 4x smaller. Quantization error remains distinct from kernel parity.
- DedicatedWorker WebGPU passed a 2x3 by 3x2 multiply with exact readback [58, 64, 139, 154].
- WebAssembly scalar and SIMD execution passed; WebAssembly threads remain unavailable because SharedArrayBuffer/cross-origin isolation are unavailable.
- Browser byte-BPE trained on a tiny synthetic fixture in 24 ms; all six round trips and manifest restore passed; measured encode throughput was about 8,333 short texts/s. Token counts were not consistently lower than Unicode code-point counts (six pairs: 16/18, 23/26, 28/31, 28/26, 26/22, 26/26), so this does not establish a Japanese token-efficiency win.
- Compression round trips passed. The synthetic FP32-like byte payload compressed to 92.65% of original; the synthetic INT8-like payload expanded slightly to 100.28%. Gzip should not be assumed useful for entropy-like quantized weights.
- Temporary IndexedDB 512 KiB write/read/SHA-256 verification and deletion passed; temporary Cache Storage round trip and deletion passed. Storage quota reported ~41.2 GB and usage 22 bytes for this origin; this is browser storage quota, not RAM. persist() was not called.

One remaining failure: transformerBlockForward returned WGSL compilation error "unresolved identifier 'p'". Source inspection found the GELU WGSL block used p.dims.x but omitted the uniform declaration at binding 2, even though the dispatch already bound pGelu at binding 2. This declaration was added on branch commit 36416f3b884b0c9c3e7827c71c00ed6b617aa780. All inline scripts, tokenizer.js and webgpu-probe-worker.js passed JavaScript syntax parsing after the edit. This is not yet device shader validation; rerun the consolidated survey once to confirm the full single-block forward test.

Architectural interpretation:
- Direct WGSL on the iPhone is a confirmed viable compute path for primitives and a tiny linear training step. Worker WebGPU is confirmed for a small compute probe.
- WebAssembly SIMD is available, but WASM threads are not; use a single-worker/direct-WGSL design unless later origin/isolation constraints are deliberately solved.
- The current evidence supports continuing toward an integrated single-block forward pass. It does not yet prove full decoder inference, Transformer backward/Adam, sustained thermal behavior, memory headroom, or conversational quality.
- Installed PWA and production-origin compatibility remain a separate gate.


## 10. Corrected consolidated iPhone survey — full single-block forward passed (2026-12-20)

User-run report timestamp: 2026-12-20T12:21:32.602Z (iPhone local time 21:21 JST). Same Safari 26.6 tab on iPhone / iOS 18_7; this is still the rawcdn.githack preview origin, not the installed Trial Zero PWA (standalone=false, no service-worker controller). No production model, private memory, or PWA storage was accessed.

The previous WGSL error `unresolved identifier 'p'` is resolved. `summary.primitiveResultsPassed` and `summary.transformerBlockForwardPassed` are both true. All ten stages of the one-block forward pipeline passed CPU-reference comparison with zero mismatches:
- LayerNorm 1
- QKV projection
- Causal multi-head attention
- Attention output projection
- First residual
- LayerNorm 2
- FFN up projection
- GELU
- FFN down projection
- Final residual

The test shape is sequence=64, width=96, four heads, head dimension=24, FFN hidden=384, batch=1, evaluation mode, dropout disabled. Deterministic synthetic inputs and weights are used. Reported timings: CPU reference 14 ms; pipeline setup 17 ms; GPU dispatch wall 3 ms; readback 4 ms. These timings are a small one-run diagnostic, include browser/queue overhead where applicable, and do not establish sustained performance or model-level latency.

Other results reconfirmed:
- 15/15 main-thread matmul/workgroup cases passed; tiled 16x16 passed. For the 256x256 case, 8x8 completed 32 dispatches in 23 ms, 16x16 in 19 ms, and tiled in 15 ms in this run. Treat as preliminary queue-completion measurements, not a definitive kernel ranking.
- The tiny GPU linear-layer MSE training step passed forward, weight/bias gradients, and SGD-updated parameter parity. This is still a one-layer synthetic training step, not Transformer backpropagation or Adam.
- FP16 storage with FP32 accumulation passed; packed INT8 and dot4I8Packed passed; the latter's 0 ms reported batch is timer-resolution-limited and not a useful speed claim.
- DedicatedWorker WebGPU passed the exact 2x3 by 3x2 compute check. This remains only a small Worker compute probe, not a multi-block Worker runtime.
- WASM scalar/SIMD passed; WASM threads remain unavailable in this context.
- IndexedDB 512 KiB write/read/SHA-256 and cleanup passed; temporary Cache Storage round trip and cleanup passed. The storage estimate showed usage 524,381 bytes while the temporary 512 KiB test payload was present; the reported deletion completed afterward. This usage is not retained model storage or RAM.
- Browser byte-BPE round trips and manifest restore passed on the deterministic synthetic fixture; encode throughput was ~7,500 short texts/s. This does not establish token efficiency or Japanese language quality.
- Synthetic gzip tests again showed FP32-like bytes at 92.65% and INT8-like bytes at 100.28% of original size.

The complete single-block forward pass is now validated on the iPhone Safari preview context. It is not a trained checkpoint, multi-layer decoder, full next-token generator, backward pass, Adam optimizer, or conversational model.

Next device gate: assemble a complete small decoder forward path by composing token/position embeddings, multiple blocks, final normalization and vocabulary logits, then compare every intermediate and final logits against an independent CPU reference. After that, test incremental token decoding/KV-cache correctness and only then begin full Transformer backward/optimizer work. Production PWA origin compatibility, background suspension, sustained thermals/battery and actual Japanese conversation quality remain separate gates.


## 11. Full two-block decoder forward diagnostic added (2026-12-20)

Added `zerochi-mobile-lab/decoder-forward.js`, `decoder-forward-test.html`, and `tests/decoder-forward.test.cjs`. The new self-contained page is separate from the existing consolidated capability sweep so the next target-device action is one focused decoder test.

The diagnostic mirrors the project-owned Python decoder's forward structure:
- Token and position embeddings are summed.
- Two configurable pre-norm decoder blocks each execute LayerNorm, QKV projection, causal multi-head attention, attention output projection, residual, LayerNorm, FFN up, GELU, FFN down, and residual.
- Final LayerNorm is applied.
- The output projection is tied to the token embedding matrix, matching ZerochiGPT.
- The complete [sequence, vocabulary] logits tensor is computed and compared; per-position greedy next-token IDs must match CPU exactly.

Default diagnostic dimensions: sequence 16, width 96, heads 4, FFN hidden 384, vocabulary 384, two layers. The test uses deterministic synthetic weights and token IDs. Every intermediate output is copied from GPU to a staging buffer and compared with a separate CPU implementation. The browser test batches all compute dispatches and stage readbacks into one command encoder to reduce repeated submission overhead.

This is still an evaluation-mode forward-only test, not trained model inference, model checkpoint import, training/backpropagation, Adam, KV-cache decoding, or dialogue-quality testing. The small CPU regression suite verifies fixture determinism, stage count and finite logits, causal prefix invariance under a changed future token, output shape handling, and invalid dimension rejection. CI success is source/CPU validation only; WGSL must be confirmed on the actual iPhone.


### Source/CPU CI check for the new full-decoder diagnostic

GitHub Actions run #152 / 50625022152 passed on commit 5ff5f71fdfbe50bca515650c0b29d5e43fe7e5ee. This includes module and HTML script syntax, deterministic fixture/stage/logit tests, causal-prefix invariance, existing Node/Python regression checks and tokenizer smoke. It is not Safari/WebGPU shader validation; the new page still requires one target-iPhone run.


## 12. Actual iPhone full two-block decoder result (2026-12-20)

User report timestamp 2026-12-20T12:33:36.170Z from iPhone / iOS 18_7 / Safari 26.6. The context is a secure Safari tab on the separate third-party preview origin (standalone=false), not the installed Trial Zero PWA. Apple WebGPU adapter, created device limits maxBufferSize 256 MiB, maxStorageBufferBindingSize 128 MiB, maxComputeInvocationsPerWorkgroup 256.

The full synthetic decoder passed:
- sequence=16, width=96, heads=4, hidden=384, vocab=384, layers=2, maxSequence=64.
- All 23/23 checkpoints passed CPU parity: embedding, ten stages per block ×2, final normalization, tied output logits.
- Every comparison had zero mismatches. Final logits max absolute error was 2.08616e-7.
- CPU and GPU greedy next-token IDs matched at every position (tokenIdMismatches=0).
- Reported timings: CPU reference 14 ms, pipeline setup 164 ms, GPU dispatch wall 6 ms, readback 3 ms.

This confirms full multi-block forward and vocabulary projection on the iPhone Safari preview context with synthetic weights and inputs. It does not prove a trained model, model checkpoint import, autoregressive KV-cache correctness, backward/Adam, long-running behavior, PWA origin compatibility, or natural Japanese conversation.

Next: one token at a time with per-layer K/V cache, append generated greedy IDs, and compare every step's logits against a CPU full-prefix recomputation. No corpus/model download or user data needed.


## 13. KV-cache incremental generation diagnostic prepared (2026-12-20)

Added the one-button `kv-cache-test.html` page and its `kv-cache-decode.js` implementation. It performs autoregressive greedy generation token by token with a persistent K/V cache per decoder layer. The cache stores K and V vectors for each position; a new token contributes one new cache row, and causal attention reads only the cached prefix ending at the current position.

Default test configuration: prompt 6 tokens, total sequence 12, 2 layers, width 96, 4 heads, FFN 384, vocabulary 384, maximum context 16. Six predicted IDs are fed back as inputs, so the latter half is genuine greedy continuation rather than a fixed teacher-forced sequence.

For each token step the GPU logit vector is compared with a fresh full-prefix CPU decoder reference using the exact current prefix. The greedy next-token ID must match CPU exactly. A separate CPU incremental-K/V implementation is also compared with full-prefix CPU at every position, and causal-prefix checks guard against future-token leakage. The output records per-step parity, generated IDs, cache byte counts, timings and environment.

A CI-discovered GELU scaling mismatch in the first CPU cached reference version has been corrected; the CPU test now checks all internal block stages as well as final logits. This is only a source/CPU validation result. The new WGSL cache write/attention kernels and dynamic GPU token feedback have not yet been validated on the target iPhone.

Device success criteria: `passed=true`, CPU cached-vs-full-prefix precheck passed, twelve GPU steps completed, all per-step logits parity and greedy token ID comparisons passed. It does not establish trained model inference, persistent app checkpointing, Transformer backpropagation/Adam, larger context performance, thermal/battery behavior, production PWA origin compatibility or Japanese conversation quality.


## 14. Actual iPhone result — two-layer autoregressive KV-cache decoding passed (2026-12-20)

The user completed `kv-cache-test.html` on iPhone Safari. Report timestamp: 2026-12-20T12:41:44.502Z. Device: iPhone / iOS 18_7 / Safari 26.6, secure visible Safari tab on the separate preview origin; standalone=false; hardwareConcurrency=4; Apple GPU adapter. This is not the installed Trial Zero PWA or production origin.

Confirmed:
- 12/12 GPU token steps passed with a two-layer decoder, prompt length 6 and greedy continuation length 6.
- At every step, GPU vocabulary logits matched an independently recomputed full-prefix CPU forward within tolerance; zero mismatches at all positions.
- GPU greedy IDs matched CPU greedy IDs exactly at all 12 positions.
- CPU incremental K/V recurrence matched the full-prefix CPU reference at all 12 positions with exact zero absolute/relative error and zero mismatches.
- Persistent per-layer cache footprint was 12,288 bytes/layer and 24,576 bytes total; each layer cache updated once per token.
- GPU logit maximum absolute error was 2.38419e-7 at its worst reported step.
- Pipeline/buffer setup: 100 ms; total GPU-step wall: 39 ms; median GPU-step wall: 3 ms.
- Created device limits: maxBufferSize 256 MiB; maxStorageBufferBindingSize 128 MiB; maxComputeInvocationsPerWorkgroup 256.

The continuation IDs were all 204. This is only the deterministic synthetic-weight test fixture and is not evidence of natural language generation. No trained checkpoint was loaded, no full Transformer gradient/Adam path was exercised, and no corpus or private Trial Zero data was used.

CI run #174 / 50626397617 passed the JavaScript/module checks, CPU cache-vs-full-prefix tests, decoder reference tests, Python regression tests and tokenizer smoke test. CI does not execute Safari WGSL; only the user-run report above confirms the GPU cache path on iPhone.

Decision: full two-block forward + token-by-token GPU inference with persistent K/V cache are now device-verified in the Safari preview context. Next architecture gate is a versioned Python-checkpoint-to-browser tensor bridge and imported-weight CPU/GPU parity. Require checksum-verified tensor names/shapes/layout/dtype, config/tokenizer identity, and tied embedding validation. A synthetic or random checkpoint may validate plumbing but must not be represented as a trained Japanese model.

Not yet verified: imported/trained checkpoint inference, Japanese response quality, full Transformer backward/Adam on iPhone, long-context throughput, sustained heat/battery, background suspension, memory headroom, and installed production-PWA origin compatibility.


## 15. Python checkpoint import bridge — CI/CPU verification passed (2026-12-20)

A versioned \`.zcwb\` package connects the Python reference model with the browser's direct WebGPU runtime. The exporter stores little-endian FP32 weights plus a schema/config/tokenizer manifest and per-tensor/payload SHA-256 hashes. PyTorch Linear matrices are transposed once to the browser kernel's row-major \`[input, output]\` layout. The output head remains tied to the token embedding.

GitHub Actions run #176 / 50627411893 passed:
- Python generated a deterministic, random-initialized (untrained) two-layer checkpoint package.
- JavaScript parsed and validated the manifest, tensor names/shapes/offsets, tokenizer identity, tied embedding metadata and SHA-256 checks.
- Browser CPU reference logits matched Python logits for the same input token IDs, max absolute error < 0.0002.
- Corrupted package bytes and invalid package magic were rejected.
- All existing decoder, KV-cache, tokenizer, and Python tests passed; Python suite: 29/29.

The iPhone-facing page is \`checkpoint-import-test.html\`. The user must select the generated \`.zcwb\` package locally. Its test page does not upload the file, call an API, or access production PWA storage.

Next target-device gate: run the imported random-checkpoint forward on the iPhone GPU and compare every intermediate/logit stage to the browser CPU reference. This verifies the actual Python-to-GPU tensor bridge; it does not verify language quality because the fixture has never been trained. Trained model inference and Japanese dialogue evaluation remain later milestones.
