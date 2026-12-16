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
