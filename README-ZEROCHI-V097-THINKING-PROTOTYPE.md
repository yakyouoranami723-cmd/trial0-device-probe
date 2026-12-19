# Trial Zero / Zerochi v0.9.7 — Thinking Engine Prototype

## Goal

Introduce a separately testable JavaScript thinking layer without replacing the existing language model or changing the existing Zerochi core.

## Files

- `trial0-zerochi-thinking-prototype-v097.html` — isolated comparison UI.
- `trial0-zerochi-thinking-prototype-v097.js` — UI controller and A/B comparison flow.
- `trial0-zerochi-thinking-engine-v097.js` — intent classification, response planning, memory relevance scoring, baseline prompt construction, and lightweight output checks.
- `trial0-zerochi-memory-reader-v097.js` — read-only reader for the existing v0.9.x IndexedDB vault.
- `trial0-zerochi-model-adapter-v097.js` — cache-only adapter for the current SmolLM2-135M WASM/q4f16 profile.

## Safety and preservation

- Use the existing canonical Home Screen PWA identity gate.
- Read the existing `trial0-zerochi-core-v090` IndexedDB stores only through `readonly` transactions.
- Do not create or upgrade the vault database; abort an IndexedDB upgrade request if the database does not exist.
- Do not write to turns, memories, vault, localStorage, or Firebase.
- Require every model file to be present in the existing `trial0-smollm135-v060` cache before loading.
- Block Hugging Face model downloads in the adapter. The adapter permits only same-origin and pinned jsDelivr runtime requests.
- Keep the v0.9.6 profile: Transformers.js 4.3.2, WASM, q4f16, one thread, 16 new tokens, repetition penalty 1.15, no-repeat n-gram size 3, and at most two generations per model load.
- Each comparison uses exactly two generations: the v0.9.6-style baseline prompt and the new thinking-engine prompt. The model is released afterward.
- Only one A/B comparison is allowed per page load. An interrupted or failed generation is not retried automatically.
- Diagnostics exclude user questions, model answers, and memory text.
- Do not edit or merge into `main`; this is an isolated experiment on the existing diagnostics Pages branch.

## What the prototype does

1. Classifies a Japanese question into a small set of intent categories.
2. Retrieves up to three relevant active memories using local text matching.
3. Builds a deterministic response plan and passes that plan to the same local model.
4. Compares the result with a baseline that reproduces the v0.9.6 core's prompt approach.
5. Flags empty output, apparent model control text, non-Japanese output, and repetitive fragments. These are heuristics, not a factuality verifier.

## Limitations

- This version does not train or modify model weights.
- It does not prove that the thinking prompt improves Japanese fluency. It creates a controlled A/B comparison.
- The underlying SmolLM2-135M model remains small and English-oriented; response quality is still bounded by that model.
- The LFM2.5-350M tokenizer/WebGPU experiments are separate and are not silently substituted here.
- The v0.9.6 16-token runtime profile has not been treated as universally stable. Stop if the page reloads, an inference fails, or a result is missing; do not retry an interrupted generation automatically.
