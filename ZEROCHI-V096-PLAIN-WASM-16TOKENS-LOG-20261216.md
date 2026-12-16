# Zerochi v0.9.6 plain-WASM 16-token probe — work log (2026-12-16)

## Prior device evidence

- v0.9.4 (default Asyncify asset path, max 8 tokens): model load 7,698 ms; generation 4,872 ms; successful, no interruption.
- v0.9.5 (explicit plain non-Asyncify WASM assets, max 8 tokens): model load 3,215 ms; generation 3,012 ms; successful, no interruption.
- v0.9.5 recorded matching-runtime plain assets:
  - `https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/ort-wasm-simd-threaded.mjs`
  - `https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/ort-wasm-simd-threaded.wasm`
- These are promising single-run measurements, not proof of universal stability or a full causal diagnosis.

## Research context

- ONNX Runtime issue #33516 describes WebKit memory usage in Asyncify WASM builds and reports that plain WASM used substantially less memory in its reproductions: https://github.com/microsoft/onnxruntime/issues/33516
- PR #33563 excluded graph construction, ONNX schema/shape inference, and Protobuf parsing from Asyncify instrumentation; the change appears in ONNX Runtime v1.32.0 release information: https://github.com/microsoft/onnxruntime/pull/33563
- Zerochi's Transformers.js 4.3.2 package pins ONNX Runtime web `1.31.0-dev.20260914-8d85527a0`, predating that change. v0.9.5 bypassed the Asyncify assets by selecting the matching-version plain build.
- Evidence from issue reproductions is not identical to this iPhone 16 PWA, so keep the causal conclusion provisional.

## Candidate change from v0.9.5

- New isolated page: `trial0-zerochi-core-v096-plain-wasm-16tokens.html`.
- Increase only `maxNewTokens` from 8 to 16.
- Keep the explicit plain WASM .mjs/.wasm URLs, the same runtime version, provider, model, q4f16 dtype, cache key, repetition controls, context size, and per-load generation limit.
- Use a fresh diagnostic namespace `trial0-zerochi-diagnostics-v096` so prior results remain intact.
- Preserve cumulative counters, five-second heartbeat, fail-closed model cache check, and remote fetch restrictions.

## Preserved

- Existing canonical PWA identity and individual ID gate.
- Existing IndexedDB, encrypted Vault, backup/restore logic, and GLB path.
- Existing model weight cache key; no model-weight download is attempted.
- v0.9.1 to v0.9.5 source files and their diagnostics remain untouched.
- No merge into the default application branch.

## Device-test interpretation

- A successful 16-token test supports stepping up the generation budget further, but a single successful test is not a stability guarantee.
- A process restart, failed generation, or missing diagnostic completion means stop and preserve the JSON; do not manually retry.
- The test evaluates runtime stability, not Japanese answer quality.

## Verification and publication

- GitHub Actions source-integrity run #1 passed all 11 tests (run id 49683595823).
- Published as an isolated page on `trial0-v0.2.1-diagnostics`.
- Pages shell cache advanced from v11 to v12; earlier cache entries were not removed.
- The temporary verification PR was closed without merging. No change to the default application branch.

## Final Pages deployment trigger

The first three automatic Pages runs for this release were cancelled while the page, Service Worker, and navigation updates were committed in quick succession. All four files are present on this Pages branch. This final work-log commit triggers one consolidated deployment; the application code and test page contents are unchanged.
