# Trial Zero / ゼロち — WBD + wllama technical evaluation record
Date: 2026-12-16 JST
Branch: `work/zerochi-model-preflight-20261216`
Status: research and isolated probe preparation; no model downloaded, no production integration.

## 1. Confirmed source facts

### Candidate model: webbigdata/Qwen3-0.6B_WBD

- Model repository: https://huggingface.co/webbigdata/Qwen3-0.6B_WBD
- Immutable model-file revision: `725cc859343759f1e7b6dcf041c13d0371278638`
- Architecture: Qwen3, 0.6B parameters, GGUF, Q8_0, Apache-2.0.
- Exact model shard manifest at the immutable revision:

| File | Exact bytes | SHA-256 |
|---|---:|---|
| Q8_0-00001-of-00002.gguf | 325,085,216 | `6991c038064ba0a9742b64500e4d282d8f0d003e358409ffef8b24b2` |
| Q8_0-00002-of-00002.gguf | 314,362,336 | `bfb73f1597257eca62361f4f88a635e192b95a2efe2505104fb04f3a699404b2` |
| **Total** | **639,447,552** | — |

The total is approximately 609.8 MiB (639.45 decimal MB). Earlier work-log wording of 609.4 MiB was an arithmetic error; this record corrects it. Hugging Face's rounded 639 MB / 640 MB UI values are consistent.

- wllama v4 supports already split GGUF files. Its API can be given the first shard URL and automatically discovers/loads the remaining shards. Therefore this model's two shards do not need to be manually merged.
- GGUF normally carries model metadata/tokenizer data, but this specific model's embedded chat-template metadata has not yet been inspected directly. The model card acknowledges the Qwen3 prompt template; exact template retrieval from this GGUF remains a pre-download validation item.
- The model developer describes Japanese, English, reasoning and everyday-conversation improvements and provides its own benchmarks. These are developer-reported results, not independent tests.

### Japanese quality caveats from the model card

Developer-reported Japanese benchmark:

| Metric | Base Qwen3-0.6B Q8_0 | WBD |
|---|---:|---:|
| JCommonsenseQA | 62.40% | 59.60% |
| JNLI | 32.20% | 72.60% |
| JSTS | 17.20% | 35.60% |
| JSQuAD | 76.00% | 82.00% |
| Average | 46.95% | 62.45% |

Important counter-evidence:
- M-IFEval prompt-level strict: 0.366 baseline → 0.238 WBD.
- M-IFEval instruction-level strict: 0.420 baseline → 0.314 WBD.
- The model card explicitly says long multi-turn conversations have limits for a 0.6B model.
- The developer's smartphone result of 17.20 tokens/sec refers to a separate 4-bit ExecuTorch build on an Android Snapdragon 720G / 3GB device. It is NOT evidence that this 8-bit GGUF build runs on iPhone Safari.
- The model card states iPhone support for the ExecuTorch variant is simulator-only. No direct iPhone 16 / iOS 26.6 GGUF browser result has been found.

### Crucial decoding setting correction

The WBD model card explicitly warns that Qwen3 can repeat or malfunction with greedy decoding (temperature 0), and recommends sampling:
- temperature 0.7
- top_p 0.8
- top_k 20
- min_p 0.01
- repeat_penalty 1.05

This is a model-specific recommendation. Do not carry over the old SmolLM2 deterministic `do_sample:false` setup into the Qwen3/WBD experiment. v0.9.6 was a SmolLM2 runtime test, not a WBD test; its gibberish does not prove WBD quality.

## 2. Inference engine: wllama

- Project: https://github.com/ngxson/wllama
- Current upstream package version observed on 2026-12-16: `@wllama/wllama 4.1.0`.
- Upstream commit: `334dd6b449006215d73f6597d35143a486aac088`.
- Matching compat package version: `@wllama/wllama-compat 4.1.0`.
- Both package versions must match; mismatch produces a runtime version error.
- Upstream source defines the default and Safari compatibility WASM CDN paths:
  - `https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/esm/wasm/wllama.wasm`
  - `https://cdn.jsdelivr.net/npm/@wllama/wllama-compat@4.1.0/wasm/wllama.wasm`
- In v4 the worker glue is embedded in the WASM file; the compat build needs only the compat WASM, not the old separate worker JS.
- If JSPI or relaxed SIMD is missing, wllama selects the slower Asyncify compatibility WASM. This is the expected Safari route, not a fatal error by itself.
- wllama requires WASM SIMD and WASM exception-handling support. Its feature checks should be reflected in the device probe.
- Multithreading requires SharedArrayBuffer and cross-origin isolation. COOP/COEP headers are required. GitHub Pages does not provide a project-specific way to add these headers, so the first shared iPhone/Chromebook implementation must assume single-thread execution unless the actual hosted origin proves otherwise.
- wllama inference runs in a worker and does not block the UI thread.
- wllama's default model cache backend is OPFS (Origin Private File System), with a separate internal `cache` directory. This is not the existing Trial Zero IndexedDB Vault or Cache Storage model cache. It is still same-origin persistent storage and must be budgeted, versioned, inspected and protected before enabling downloads.
- Offline loading is not automatic by assumption: the wllama ModelManager config has `allowOffline` default false. The future adapter must explicitly and safely define offline behavior.
- wllama v4 supports split GGUF shards and resumes interrupted downloads when the server/storage support it.
- Exact JS module graph size, default WASM size, compat WASM size, actual total runtime transfer and iOS storage retention are still unknown. Do not advertise a complete download size yet.

## 3. Architecture decision

Do NOT modify the current production Core or its existing model cache.

Use a replaceable inference adapter boundary:

`Zerochi identity + encrypted Vault + history + memory + permissions + avatar`
→ stable internal `generate(messages, options, callbacks)` interface
→ selected runtime adapter (current Transformers.js fixture / future wllama / future Apple-native adapter)
→ model weights.

The model is not the individual. A runtime/model can be replaced without changing person ID, memory, conversation history, avatar or recovery. Keep the existing SmolLM2 model only as a regression fixture for the old ONNX/WASM path, not as the intended Japanese conversation model.

Cross-platform target remains browser/PWA-first with a shared user-facing setup, not a mandatory Apple Shortcuts workflow. Apple Shortcuts is only a manual iPhone comparison and is not a product dependency.

## 4. Required staged tests

### Stage A — no-download device capability
Use the v0.2 read-only browser capability probe. Test:
- iPhone 16 / iOS 26.6 Safari browser (not install a new PWA).
- School HP Chromebook / Chrome.
- WASM, SIMD, exceptions, JSPI, relaxed SIMD, Worker, SharedArrayBuffer, crossOriginIsolated, multithread, OPFS API, storage estimate, WebGPU.
No model/runtime downloads or storage writes are allowed in this stage.

### Stage B — runtime-only test
Before any model weights:
- Pin the exact wllama package and WASM assets.
- Measure JS + WASM runtime downloads separately for default and compat paths.
- Confirm MIME, CORS, range requests and cache behavior.
- Use a tiny public test GGUF only after user approval, with a separate origin/cache and explicit download size.
- Verify model load/unload and worker termination without using production identity or Vault.

### Stage C — WBD model test
Before download:
- Show exact total model bytes (639,447,552) plus runtime bytes as separate lines.
- Show required free storage estimate and expected peak memory caveat.
- Download only after explicit user tap; support cancel, partial cleanup, resume and verify both shard SHA-256 hashes.
- Use a dedicated model cache namespace, not `trial0-smollm135-v060`.
- First prompt set must include:
  1. simple Japanese factual recall: 「サメの特徴をひとつ教えて」
  2. general fact with an unambiguous answer
  3. Japanese natural phrasing
  4. exact format-following instruction
  5. short multi-turn context carryover
  6. repeated prompt to detect repetition
  7. unknown/uncertain fact where the model should admit uncertainty
- Keep each prompt short initially. Record prompt text separately from diagnostics; diagnostic JSON should not contain private conversation or memory content.
- Use WBD's sampling settings as the initial reference, then vary one parameter at a time only after a reproducible baseline.
- Score answer correctness, Japanese naturalness, relevance, repetition, instruction following, latency and process stability separately.
- One good answer does not pass the model. Require multiple prompts and repeated sessions on both devices.

### Stage D — individual integration
Only after A–C pass:
- Add a new adapter behind the stable interface.
- Preserve model-independent individual identity and Vault.
- Keep shared club knowledge, personal memory and external general knowledge separate.
- Never allow model output to directly mutate records or execute arbitrary tools.
- Keep append-only, provenance-preserving shared-memory proposals subject to permissions and review.
- Test encrypted backup/restore before any production cutover.

## 5. Current engineering artifacts

- `trial0-model-preflight-v01.html`: read-only candidate comparison prototype.
- `trial0-browser-capability-probe-v01.html`: initial read-only capability probe; its SIMD/JSPI coverage was incomplete for wllama.
- `trial0-browser-capability-probe-v02.html`: updated no-download probe, including exact wllama feature checks (WASM SIMD, exception handling, JSPI, relaxed SIMD, multithread, OPFS).
- `tests/zerochi-browser-capability-probe-v02.test.mjs`: static safety and syntax tests.
- `.github/workflows/verify-zerochi-browser-capability-probe-v02.yml`: isolated CI workflow.

The v0.2 probe is hosted only in the work branch so far. It has not been published or run on the user's devices. The next step is to finish static CI, safely expose the page outside the existing PWA's Service Worker scope, then request the two real-device JSON reports. Do not publish the page into the canonical PWA shell or change the production Service Worker just to run this test.

## 6. Source links

- WBD model card and benchmark: https://huggingface.co/webbigdata/Qwen3-0.6B_WBD
- Immutable WBD model file revision: https://huggingface.co/webbigdata/Qwen3-0.6B_WBD/tree/725cc859343759f1e7b6dcf041c13d0371278638
- Exact shard 1 hash/bytes: https://huggingface.co/webbigdata/Qwen3-0.6B_WBD/blob/725cc859343759f1e7b6dcf041c13d0371278638/Q8_0-00001-of-00002.gguf
- Exact shard 2 hash/bytes: https://huggingface.co/webbigdata/Qwen3-0.6B_WBD/blob/725cc859343759f1e7b6dcf041c13d0371278638/Q8_0-00002-of-00002.gguf
- wllama v4.1.0 upstream commit: https://github.com/ngxson/wllama/commit/334dd6b449006215d73f6597d35143a486aac088
- wllama v4 guide: https://github.com/ngxson/wllama/blob/master/guides/intro-v4.md
- wllama compatibility docs: https://github.com/ngxson/wllama/blob/master/compat/README.md
