# Zerochi v0.9.5 plain-WASM runtime probe — work log (2026-12-16)

## Device result that preceded this candidate

The user's v0.9.4 report:
- Existing individual verified; same person ID prefix.
- Model cache 5/5; no model download attempted.
- Model initialized successfully in 7,698 ms.
- One generation started with an eight-token maximum and completed in 4,872 ms; output length 4 JavaScript characters.
- No generation_failed, pending recovery, process restart, or interruption was recorded.
- There was no five-second generation heartbeat because generation completed in less than five seconds.
- This establishes one successful short generation, not reliability at the previous 40-token budget.

## Stronger upstream runtime hypothesis

The inspected Transformers.js 4.3.2 source at commit `028721487d55aac3c7f6bad8d87d1b3511a1027c`:
- Browser backend imports `onnxruntime-web/webgpu` even when the model is configured with `device:'wasm'`.
- The package manifest pins `onnxruntime-web@1.31.0-dev.20260914-8d85527a0`.
- The backend source sets `wasmPathSuffix = '.asyncify'` by default, only removing it for Safari versions below 26 without WebGPU. On an iOS 26 browser with WebGPU exposed, the default paths therefore point to the Asyncify build.
- Source files:
  - https://github.com/huggingface/transformers.js/blob/028721487d55aac3c7f6bad8d87d1b3511a1027c/packages/transformers/src/backends/onnx.js
  - https://github.com/huggingface/transformers.js/blob/028721487d55aac3c7f6bad8d87d1b3511a1027c/packages/transformers/package.json
- Transformers.js 4.3.2 release date: 2026-10-28. https://github.com/huggingface/transformers.js/releases/tag/4.3.2

Related upstream report:
- ONNX Runtime issue #33516 describes WebKit high memory usage even when the session asks only for `executionProviders:['wasm']`, because the WebGPU ESM bundle can load `ort-wasm-simd-threaded.asyncify.wasm`.
- Its author reported that excluding non-async graph code from Asyncify reduced measured WebKit memory substantially. The related ONNX Runtime PR #33563 was referenced on 2026-10-29 and the issue was closed as fixed on 2026-11-02.
- https://github.com/microsoft/onnxruntime/issues/33516
- https://github.com/microsoft/onnxruntime/pull/33563
- The issue's measurements are from WebKit/WPE and test models, not this exact iPhone app. It is strong mechanism evidence, not proof that this specific model is crashing for the same reason.

Additional official API support:
- ONNX Runtime documents `env.wasm.wasmPaths` as an override for the WASM factory and binary path.
- https://onnxruntime.ai/docs/tutorials/web/deploy.html
- https://onnxruntime.ai/docs/api/js/interfaces/Env.WebAssemblyFlags.html

## Candidate v0.9.5 change from v0.9.4

- New page: `trial0-zerochi-core-v095-plain-wasm-runtime.html`.
- Immediately after loading Transformers.js, read the exact ONNX Runtime web version from `env.backends.onnx.versions.web`.
- Override `env.backends.onnx.wasm.wasmPaths` to the matching-version plain `ort-wasm-simd-threaded.mjs` and `ort-wasm-simd-threaded.wasm` files, without the `.asyncify` suffix.
- This happens before pipeline/session creation.
- A diagnostic event records the runtime version and selected asset paths. No chat text, model output, or long-term memory is recorded.
- Keep generation capped at eight tokens, so the only intended runtime experiment is the WASM binary/factory path selection.
- Fail closed if the runtime version or WASM configuration cannot be read.

## Preserved

- Exact same model, WASM/q4f16 provider selection, Transformers.js 4.3.2 JavaScript API, and model cache key.
- Existing PWA marker and individual ID gate.
- Existing encrypted IndexedDB database, backup/restore, and GLB path.
- Existing one-thread WASM setting, cache preflight, blocked non-CDN model fetches, and two-generation safety limit.
- The previous v0.9.1 through v0.9.4 pages, diagnostics, and model cache entries are not modified.
- No change is made to the default application branch.

## Device-test interpretation

- If v0.9.5 reports the plain `.mjs` and `.wasm` URLs and completes the same one-shot test, it supports the hypothesis that the previous Asyncify path contributed to instability.
- If session initialization or inference fails, retain the diagnostics and return to v0.9.4; do not delete caches or manually retry.
- One successful short test still does not prove long-run stability or answer quality. A later controlled step-up can follow only after this runtime comparison.

## Source verification and publication

- GitHub Actions source-integrity run #2 passed all 12 tests (run id 49682805210).
- PR verification run #3 also passed (run id 49682831479).
- Published as an isolated page on `trial0-v0.2.1-diagnostics`; the Pages shell cache advanced from v10 to v11 and prior caches are preserved.
- No merge to the default application branch; v0.9.4 remains untouched.
