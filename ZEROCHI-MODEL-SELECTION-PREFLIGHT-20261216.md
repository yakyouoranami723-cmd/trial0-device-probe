# Trial Zero model-selection preflight
Date: 2026-12-16 JST
Status: research decision; no model download, no runtime integration, no deployment

## Decision

Do not continue tuning SmolLM2-135M for Japanese conversation. Preserve it only as a known-small WASM runtime regression fixture.

Do not make Apple Shortcuts part of Trial Zero. The shortcut experiment is frozen as an optional, one-off iPhone comparison only. It is not a product architecture and must not become a setup requirement for Light/Oto users.

The next model experiment should compare two different routes rather than assume Transformers.js/ONNX is the only browser runtime:

1. **Primary research candidate: webbigdata/Qwen3-0.6B_WBD (GGUF, llama.cpp/WASM/wllama browser route).**
   - Model card explicitly describes Japanese-enhanced continued training, Japanese/English support, Apache-2.0, and browser/mobile use.
   - The model card text reports a 610 MB Q8_0 artifact, while the repository Files listing shows two shards of 325 MB and 314 MB (639 decimal MB total). 639 MB is approximately 609.4 MiB, consistent with a rounded 610 MiB figure; this is a unit-notation difference, not evidence of missing weights. Exact raw byte sizes and an immutable revision are still required for the download manifest. The card also reports a browser demo using WASM + llama.cpp. Its reported 17.20 tokens/s on an older Android device is developer-reported, not independently verified and not transferable to iPhone.
   - This is the strongest language/runtime fit found so far, but it is a different inference engine from the current Transformers.js ONNX code. Treat it as an adapter experiment, not a replacement decision.

2. **Secondary comparison candidate: onnx-community/Qwen3-0.6B-ONNX, q4f16 (570 MB model file).**
   - Directly fits the current Transformers.js + ONNX architecture.
   - Base Qwen3 model card claims support for 100+ languages and Apache-2.0.
   - It is not the Japanese-enhanced WBD fine-tune. Its ONNX repository includes multiple model artifacts; only the q4f16 file size is confirmed here, not the total set of required tokenizer/config/runtime files.

3. **Control candidate: onnx-community/Qwen2.5-0.5B-Instruct-ONNX, q4f16 (483 MB model file).**
   - Smaller ONNX comparison, instruction-tuned, official Qwen2.5 model card lists Japanese among 29+ supported languages and Apache-2.0 for the base model.
   - It is older than Qwen3 and has no special Japanese fine-tuning claim. Keep as a control, not the presumed winner.

## Why the project is not iPhone-only

The first test device is the user's iPhone 16 (iOS 26.6), because it is available. That does not make iPhone-only a permanent product requirement.

The development environment is a school HP Chromebook. The same individual core should run through capability-tested adapters:
- Browser WASM/CPU baseline (cross-browser candidate).
- Browser WebGPU only when both browser and inference runtime report support.
- Future Apple-native adapter only if a suitable native build environment becomes available.
- Optional remote adapter only after separate privacy, consent, cost, age/school suitability review; never silently default to remote transmission.

The user-facing product must not require each Light/Oto user to configure Apple Shortcuts.

## Important distinction: model knowledge vs external knowledge

A model does not become knowledgeable because the system prompt says it is knowledgeable. Nor does it learn a fact permanently because a retrieved document was included in one prompt.

Trial Zero needs separate mechanisms:
- model weights: general learned capabilities;
- retrieval: source-backed external/project facts supplied for a specific turn;
- private memory: user-approved persistent personal facts with provenance and scope;
- conversation history: recent dialogue context;
- shared Raimei knowledge: separately permissioned club records.

A response must be able to say "unknown" or cite a retrieved source. It must not fabricate a shark fact merely to fill the answer.

## No-download preflight gate

No model download or cache mutation is authorized by this research note.

Before asking the user to test a candidate, produce a no-download preflight page/manifest that reports:
- exact model repository and immutable revision/commit;
- every required file (weights, tokenizer, config, generation config, chat template, WASM runtime assets);
- exact byte size per file and total expected transfer/storage;
- cache key isolated from `trial0-smollm135-v060`;
- runtime package and exact version;
- browser/OS capability checks and fallback behavior;
- memory estimate and peak-load risk (not just file size);
- integrity hashes where available;
- rollback path that leaves existing cache, IndexedDB, encrypted Vault, install identity, backup data, and accepted GLB untouched.

Only after the preflight is visible should the user explicitly authorize a download. Never download Qwen candidates automatically.

## Controlled experiment design

For each candidate:
1. Use a fresh isolated model profile and cache key. Do not touch existing SmolLM cache.
2. Start with one-turn tests only (`contextPairs: 0`) to avoid the v0.9.6 history contamination.
3. Use the same Japanese test prompts across candidates:
   - "サメの特徴を一つ教えて。"
   - "サメは魚類ですか。短く理由も説明して。"
   - "知らないことを聞かれたら、どう答えるべき？"
   - "次の文章を一文で要約して: [fixed neutral Japanese paragraph]"
4. Record model load time, first-token time, total generation time, output length, memory estimate, cache status, interruption/error, and exact visible output.
5. Test iPhone first, then actual Chromebook. Generic browser compatibility tables are not a substitute for the user's hardware.
6. Score language correctness, instruction following, factuality, and stability separately. A completed generation is not a quality pass.
7. Do not proceed to multi-turn memory, tools, avatar, or shared knowledge until single-turn Japanese quality and runtime stability pass.

## Adapter contract (model-neutral)

The core must not import a specific model library directly. A model adapter should expose:
- `availability()`: capability and platform check, no download;
- `preflight()`: required assets, total bytes, storage and memory estimate;
- `load()`: explicit, cancellable load;
- `generate(messages, options)`: normalized text result plus timing/usage metadata;
- `release()`: dispose resources;
- `capabilities()`: context, languages (claims vs verified), streaming, tool format, offline requirements.

The core owns identity, persona, conversation store, private memory, retrieval, permissions, audit, quality gate, tool broker, avatar/body controller, backup/restore and migration. Adapter changes must not change individual identity or stored data.

## Quality and safety gate

Do not save an answer as completed when it is:
- empty, malformed, visibly garbled, language-mismatched, or severely repetitive;
- interrupted, timed out, or only partially generated without an explicit partial marker;
- exposing internal special tokens or invalid structured output.

Keep turn states explicit: pending, completed, failed, held. Failed output must not be treated as learned memory. Model output must never directly execute arbitrary actions; app-side validation and an allowlist remain mandatory.

## Known evidence and limits

- SmolLM2-135M v0.9.6 completed a 16-token generation but produced nonsensical Japanese in the user's screenshot. This is a quality failure, not a runtime success for the product.
- v0.9.5 plain-WASM path completed one short generation faster than the earlier Asyncify path. This is a useful runtime clue, not a reliability guarantee.
- ONNX Runtime's current browser table lists WASM/CPU for Safari iOS and Chrome iOS, while ONNX Runtime WebGPU is not listed as supported on iOS browsers. Browser WebGPU API presence alone does not prove ONNX Runtime WebGPU provider support.
- Fully offline cold-start is not proven. Cached model weights do not prove that the JS package, tokenizer, WASM binary/factory, and all other runtime assets are cached.
- WBD's reported browser speed is from its author/model card; it is not independent evidence for iPhone 16 or the Chromebook. The model card's 610 MB label and repository's 325 MB + 314 MB = 639 MB displayed shards are consistent after decimal MB / binary MiB conversion (about 609.4 MiB); exact raw byte totals and a pinned revision are still required.
- The WBD route can use wllama, a browser-side llama.cpp/WASM binding that loads GGUF directly, runs inference in a worker, supports CPU WASM without a backend, and documents OPFS caching. This is a genuinely different adapter route from Transformers.js/ONNX.
- wllama V4's default build uses JSPI and relaxed SIMD; its compatibility package provides a slower Asyncify-based fallback for Safari. The wllama documentation marks Safari as compat mode rather than the fastest path. This makes iPhone 16 PWA feasibility plausible but still unproven; exact iOS 26.6 PWA test is mandatory before choosing it.
- The existing ONNX v0.9.5 plain-WASM improvement does not predict wllama compatibility or performance. These are separate runtimes and must be tested independently.
- Model file size is not total download size or peak RAM usage. The full manifest must be computed before any download.

## Sources checked 2026-12-16

- Qwen3-0.6B model card: https://huggingface.co/Qwen/Qwen3-0.6B
- Qwen3-0.6B ONNX model card: https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX
- Qwen3-0.6B ONNX q4f16 file: https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX/blob/main/onnx/model_q4f16.onnx
- Japanese-enhanced Qwen3-0.6B_WBD model card and file tree: https://huggingface.co/webbigdata/Qwen3-0.6B_WBD
- Qwen2.5-0.5B-Instruct model card: https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct
- Qwen2.5-0.5B-Instruct ONNX q4f16 file: https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/blob/main/onnx/model_q4f16.onnx
- ONNX Runtime Web browser compatibility: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- Transformers.js documentation: https://huggingface.co/docs/transformers.js/index
- wllama browser llama.cpp/WASM binding and OPFS/worker architecture: https://github.com/ngxson/wllama
- wllama Safari compatibility package (Asyncify fallback): https://github.com/ngxson/wllama/tree/master/compat

## Immediate next engineering task

Completed on isolated branch `work/zerochi-model-preflight-20261216`: a read-only candidate comparison page and static checks exist. The page does not fetch model files, modify storage, register a service worker, or connect to the canonical PWA. It deliberately marks the full asset manifest and total bytes as unknown.

Next engineering task: resolve exact immutable revisions and every required file for the primary WBD + wllama route, including both single-thread and Safari compatibility WASM assets, JS package assets, tokenizer/template metadata, and total bytes. Then compare with the ONNX alternatives. Do not implement download or inference until this manifest and iPhone/Chromebook compatibility assessment are complete. Keep all work isolated from the canonical PWA.
