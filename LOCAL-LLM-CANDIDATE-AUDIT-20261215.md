# Trial Zero — Local LLM candidate audit (2026-12-15)

## Decision

Do **not** replace the current v0.9.1 inference adapter with WebLLM + Qwen2.5-1.5B yet. Keep the current Core and model cache path intact. Prepare an isolated WebGPU capability/model trial first, with an explicit fallback and no automatic model download from the production Core.

The user's screenshot identifies WebLLM + Qwen2.5-1.5B as a promising candidate. Public technical evidence supports feasibility as a candidate, but not reliable operation on this exact iPhone 16 / iOS 26.6 installation.

## Evidence

1. WebGPU is available by default in Safari on iOS 26 according to the GPUWeb implementation-status page. This establishes API availability, not that every inference engine/model fits or runs stably.
   - https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
2. Transformers.js v4.3 release notes explicitly list WebGPU support for Safari 26+. The v0.9.1 app currently uses Transformers.js v4.3.2 but hardcodes `device: 'wasm'`; it is not currently using WebGPU.
   - https://github.com/huggingface/transformers.js/releases
3. WebLLM's model catalog lists Qwen2.5-1.5B-Instruct-q4f16_1-MLC at an estimated 1.6 GB VRAM; the 0.5B q4f16 variant is listed at about 945 MB. These are estimates, not a measured iPhone allocation or a guarantee of successful loading.
   - https://webllm.mlc.ai/models/
   - https://github.com/mlc-ai/web-llm/blob/main/src/config.ts
4. WebLLM requires a WebGPU-compatible browser. Its getting-started documentation recommends verifying browser WebGPU capability before attempting inference.
   - https://github.com/mlc-ai/web-llm/blob/main/docs/user/get_started.rst
5. A WebLLM issue documents Safari on iOS 26 terminating a page after a larger model finished downloading. A collaborator suspected process memory pressure; the issue is anecdotal and does not establish a universal limit or prove that Qwen2.5-1.5B will fail. It does demonstrate that a successful download is not proof that model initialization/inference will survive.
   - https://github.com/mlc-ai/web-llm/issues/753

## Implications for this project

- The current v0.9.1 profile is SmolLM2-135M on WASM CPU. It is a conservative fallback, not a suitable final Japanese conversation model.
- The screenshot's Qwen2.5-1.5B proposal is technically plausible but carries a material iOS WebKit memory risk. The 1.6 GB figure is GPU-memory estimate only; it must not be confused with total device RAM, WebContent process headroom, download size, or persistent storage size.
- A 0.5B model is a safer first WebGPU experiment than 1.5B, but quality and Japanese behavior still need direct evaluation.
- Transformers.js v4.3.2 may be a lower-disruption experiment because it already exists in the current app. Its WebGPU path still requires a compatible ONNX export/model and real-device validation. Changing only `device: 'wasm'` to `webgpu` is not a valid migration plan by itself.
- WebLLM and Transformers.js use different model packaging/runtime/cache systems. They must have separate adapters and cache namespaces. Do not let one runtime delete or overwrite the other's cache.
- No candidate should be automatically downloaded on app boot. First-run model download must be an explicit user action with size, storage, network, and cancel/recovery behavior shown.
- The production app must keep the current model/cache and encrypted personal data untouched until a candidate has passed load, short Japanese generation, repeated generation, background/foreground, reload, and cache-reuse checks on the actual iPhone.
- If WebGPU is unavailable or the device loses its GPU process, fail closed and return to a safe state; do not loop retries or silently switch engines during a conversation.

## Proposed next engineering stage (before any production switch)

1. Build a separate, non-production WebGPU probe page/branch. It should only check `navigator.gpu`, request an adapter/device, report non-sensitive adapter limits/features, and release the device. It must not download a model.
2. On the actual iPhone PWA, run and save the probe result. Do not infer iPhone behavior from Chromebook results.
3. If the probe succeeds, test a low-memory candidate first (Qwen2.5-0.5B q4f16_1 or a Transformers.js-compatible small Japanese-capable model). Keep the existing Core and cache untouched.
4. Only after stable results should the 1.5B Qwen candidate be attempted. Record model download size, estimated VRAM, load outcome, time-to-first-token, tokens/sec if measurable, and whether Safari/PWA survives.
5. Compare Japanese response quality using a fixed, harmless prompt set and check for repetition, truncation, instruction following, and memory-grounding. A successful single greeting is not enough.

## Current verification boundary

- Verified from repository source: current v0.9.1 uses Transformers.js 4.3.2, WASM, SmolLM2-135M; model cache check is fail-closed; no automatic model download is intended.
- Verified from public docs/issues: Safari iOS 26 has WebGPU availability; Transformers.js v4.3 supports Safari 26 WebGPU; Qwen2.5-1.5B q4f16_1 catalog estimate is about 1.6 GB VRAM; larger-model Safari crashes have been reported.
- Not verified: WebGPU adapter on this user's iPhone 16 / iOS 26.6; actual VRAM headroom; Qwen2.5-1.5B load/inference; real Japanese quality; Safari process memory behavior; sustained performance.
- No production HTML, published Pages branch, manifest, Service Worker, existing caches, GLB, or user data were changed for this audit.


## Isolated WebGPU probe implementation (2026-12-15)

- Added `zerochi-webgpu-probe-v01.html` on the work branch only.
- The page performs no model/runtime import, no network fetch, no inference, and no persistent storage access. On explicit tap it checks secure-context status, requests a low-power WebGPU adapter/device, reports exposed feature names and selected limits, then destroys the device.
- It deliberately does not report vendor/device identifiers or user-agent strings.
- It warns that adapter/device success does not establish available VRAM, Safari process headroom, model loadability, inference stability, or Japanese response quality.
- Added `tests/zerochi-webgpu-probe.test.mjs` to check script syntax and these privacy/safety boundaries.
- Updated CI to run all `tests/*.test.mjs` (the first CI invocation did not include the newly named test due to the older filename glob; this was corrected before treating the run as verification).
- GitHub Actions Run #42: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49456731572
- Result: **SUCCESS / 51 tests passed / 0 failed**.
- This is source/static test coverage only. The probe has not been deployed to Pages and has not run on the user's iPhone. No production branch, PWA shell, Service Worker, model cache, encrypted database, or GLB was changed.

## Current stop point

The previously missing user operation is now complete. On 2026-12-15 the user uploaded the original `Zerochi.glb` to the root of `trial0-v0.2.1-diagnostics`. Its size (2,193,252 bytes) and Git blob SHA-1 (`615959a006ec4cc66f90081c21c0bff7bd40cd75`) match the asset recorded in the earlier Core audit. The GLB header and JSON chunk were inspected: glTF 2.0, declared length matches the full file, scene `Zerochi`, 40 nodes, 13 meshes, one 27-joint skin, and animation clips `Float`, `Swim`, and `Greet`. This is structural inspection, not a rendered-avatar or iPhone performance test. The same original Git blob is now added to the work branch, and a CI test validates the checksum and GLB structure. The Pages branch still does not contain the Core HTML or the staged v07 Service Worker / Core link; deployment remains held until the new asset-integrity CI passes. Next: verify that CI run, then atomically update the existing Pages branch with Core HTML + index link + v07 Service Worker while retaining the existing manifest identity and old caches. After Pages deployment succeeds, the next unavoidable operation is the user's iPhone test in the existing Home Screen PWA. No background process continues after a reply; work resumes when another message arrives.
