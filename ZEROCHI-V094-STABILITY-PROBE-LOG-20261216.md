# Zerochi v0.9.4 WASM stability probe — work log (2026-12-16)

## Purpose

Investigate why v0.9.3 loads the cached SmolLM2-135M model successfully but the iPhone PWA page restarts during the first generation. The user-reported diagnostics contained two generation starts, followed by two new page sessions and recovery of one pending turn. No ordinary generation failure, unhandled rejection, or pagehide record was present.

## External technical research

- WebKit Bug 304810 reports a WebAssembly compilation memory spike that caused the WebContent process to be killed on iOS 26.6.2 / iPhone 16 Pro. The report describes transient compiler allocations and distinguishes them from an application-level leak: https://bugs.webkit.org/show_bug.cgi?id=304810
- ONNX Runtime issue #26827 is primarily a JSEP-mode report; it explicitly says the standard non-JSEP WASM backend worked in its test. The current Zerochi profile sets Transformers.js `device:'wasm'`, so this issue is contextual only, not a direct match until the exact runtime bundle selected by v4.3.2 is confirmed: https://github.com/microsoft/onnxruntime/issues/26827
- ONNX Runtime's browser support matrix lists WASM/CPU as supported on Safari iOS, but that is a compatibility statement, not a guarantee against memory-pressure termination: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- WebKit Bug 304810 is an SQLite/WebAssembly reproduction, not Transformers.js. It makes compiler-related WebKit memory pressure a plausible mechanism, but not a proven cause for this device/model. The user device reports iOS 26.6, while the repro cited iOS 26.6.2. The JSEP issue above must not be treated as a direct match for the current WASM profile.

## Candidate changes from v0.9.3

1. New candidate file: `trial0-zerochi-core-v094-stability-probe.html`.
2. Maximum generated tokens reduced from 40 to 8. No other inference-profile parameter changes.
3. Add five-second generation heartbeats with elapsed time, page visibility, and JS heap size only when the browser exposes it. No user prompt, model output, or memory text is recorded.
4. Persist cumulative diagnostic counters across page restarts; legacy v0.9.3 diagnostic data is not read or overwritten.
5. Diagnostic namespace isolated as `trial0-zerochi-diagnostics-v094`.

## Preserved

- Existing canonical Home Screen PWA identity gate and individual ID.
- Existing IndexedDB database and encrypted Vault.
- Existing SmolLM2-135M model, WASM/q4f16 profile, Transformers.js 4.3.2, and model cache key.
- Existing five-file cache preflight and fail-closed behavior; no model download is attempted.
- Existing context window, repetition controls, and two-generation-per-load guard.
- Existing backup/restore logic, GLB path, and previous candidate pages.
- No changes to v0.9.1, v0.9.2, or v0.9.3.

## Interpretation

- If the 8-token run completes, the long generation budget may contribute to the instability, though it will not prove that 40 tokens alone caused it.
- If it restarts before completion, the cause may occur before or very early in token decoding (for example, runtime compilation or memory pressure). The heartbeat trail should narrow the point.
- This is a stability probe, not an answer-quality test. An 8-token response may be incomplete or ungrammatical by design.
- Automated tests validate source integrity and JavaScript syntax only; they do not simulate iOS WebKit memory behavior.

## Device test handoff

Use the existing Home Screen PWA, navigate within it to the v0.9.4 stability probe, verify the individual ID is unchanged and the model cache still reports 5/5, then run exactly one short, non-sensitive test prompt. Do not manually retry an interrupted turn. Export the diagnostics JSON and return it for analysis.

## Source verification

- GitHub Actions PR verification run #3 completed successfully: 14 tests passed (run id 49673336776).
- Verification PR #2 is temporary and will remain unmerged; it exists only to execute the repository workflow.
- Published as an isolated page on `trial0-v0.2.1-diagnostics`; no app merge to the default branch.
