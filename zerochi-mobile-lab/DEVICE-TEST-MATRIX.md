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
| Model-shaped matmul | `webgpu-matrix-benchmark.html` contains five shapes and 4/8/16 workgroup-size candidates | Code/CI checked; not yet run on iPhone |
| Python Transformer | Forward, finite loss, backward gradient, and generation shape tests | CI only; Python reference, not iPhone runtime |
| Byte-BPE | UTF-8/Japanese round trip, tokenizer fit and serialization checks | CI only; no browser JS tokenizer integrated |
| Dataset integrity | Provenance, group split, deduplication, failed-translation filtering and train/validation/test separation checks | CI only; no external corpus ingested |
| Conversation contract | Orchestrator, missing-model honesty, dialogue context, memory/action restrictions | Node regression tests only; not a trained conversational model |

## 2. One-run iPhone suite

Use `zerochi-mobile-lab/device-capability-survey.html`. The suite should have one run button, live per-stage progress, independent error isolation, a single JSON report, deterministic synthetic inputs, and strict resource caps. It must not fetch model weights, use private data, alter production storage, or ask for storage-persistence privileges.

### A. Runtime and platform
- Exact user agent, iOS/Safari tokens, secure context, standalone-PWA display mode, service-worker control, page visibility.
- Worker, DedicatedWorker, IndexedDB, Cache Storage, CompressionStream/DecompressionStream, Streams, transferable ArrayBuffer, SharedArrayBuffer, cross-origin isolation.
- WebAssembly presence and actual SIMD module validation.
- Storage quota/usage estimate and persistent-state read only (`persisted()`, never call `persist()` again).

### B. WebGPU capability
- Main-thread WebGPU and adapter acquisition.
- Adapter info (best-effort; browser may intentionally reduce identifying detail), advertised features, WGSL language extensions, all exposed adapter limits.
- Device creation, actual shader compile/pipeline/dispatch/readback, validation error scopes, device-lost status.
- Actual shader-f16 kernel only when `shader-f16` is advertised and can be enabled.
- Timestamp-query feature support; actual timestamp query only when support and implementation are confirmed. Queue wall-time remains the portable timing baseline.
- Safe buffer-allocation ladder: 1, 4, and 16 MiB, sequential creation and immediate release.
- Main-thread versus DedicatedWorker GPU compute.

### C. Model-shaped performance and numerical parity
- QKV: [64,96] × [96,288].
- FFN up: [64,96] × [96,384].
- FFN down: [64,384] × [384,96].
- One-head attention score: [64,24] × [24,64].
- Scale case: [256,256] × [256,256].
- Compare workgroup sizes 4×4, 8×8, 16×16 when within device limits; include a tiled shared-memory candidate when supported.
- One warm-up and repeated measured dispatches; report queue-completion wall time separately from setup, upload, readback, and CPU reference. It is not a pure GPU-core timer.
- Check each GPU output against deterministic CPU reference with absolute and relative error and mismatch count.

### D. Transformer primitives
- Embedding lookup/gather.
- Elementwise add/multiply, GELU, and residual addition.
- Stable row-wise softmax.
- LayerNorm (the current Python reference uses it) and RMSNorm (a candidate alternative).
- Causal self-attention forward on a small deterministic fixture.
- FP16 input/compute support and accuracy versus FP32, if shader-f16 is available.
- These are component tests, not proof that a full decoder has been ported.

### E. Training feasibility
- One tiny linear layer's forward, MSE-derived gradient, backward matrix products, and SGD weight update on GPU, compared against CPU reference.
- This is a training-kernel feasibility test, not Transformer backpropagation. A full Transformer backward pass remains a later engineering milestone.
- Record CPU and GPU times separately and make no assumption GPU must win at small sizes.

### F. Storage and model-loading primitives
- Temporary IndexedDB write/read/checksum/delete with a small synthetic payload; use a uniquely named temporary database and delete it afterward.
- Small Cache Storage write/read/delete if available; never touch the production cache.
- Buffer upload and readback throughput for bounded payload sizes.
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
