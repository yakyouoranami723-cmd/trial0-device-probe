# Zerochi Japanese Response Quality Research
Date: 2026-12-20
Scope: Trial Zero / Zerochi, iPhone-first PWA, free-first, preserve existing identity, IndexedDB vault, model caches and v0.9.6 core.

## Executive conclusion

The v0.9.7 experiment proves that the separate orchestration layer can run, but does not demonstrate better Japanese generation. In the user-provided run:
- Same model: `onnx-community/SmolLM2-135M-Instruct-ONNX`
- Provider: WASM, q4f16
- Existing model cache: 5/5, no model download attempted
- Baseline: 4,822 ms, 14 output characters
- Thinking route: 11,599 ms, 13 output characters
- Thinking route retrieved zero memories
- Both routes used one generation; A/B used two total generations

SmolLM2-135M's own model card says it primarily understands and generates English. Therefore, asking it to answer Japanese through a longer system prompt is an unsuitable primary strategy. The longer prompt increases input processing time without adding Japanese ability.

## What program logic can and cannot improve

Program logic can improve:
1. Routing predictable intents to deterministic JS functions.
2. Retrieving accurate user/club memories and evidence.
3. Selecting tools for calculations, dates, search and structured operations.
4. Enforcing schemas for tool calls or structured outputs.
5. Detecting empty answers, prompt echoes, repeated sequences, off-language output and unsupported claims.
6. Re-prompting once with specific feedback, only when a checker detects a repairable defect.
7. Falling back to a truthful short Japanese response instead of displaying obviously broken output.

Program logic alone cannot install Japanese linguistic knowledge that is absent from the language model. Token-count limits, temperature and prompt edits can change output length or variation; they do not reliably create Japanese fluency.

## Model candidates

### Priority A: LFM2.5-350M-ONNX — reuse the existing investigation first
- 350M, multilingual including Japanese.
- Official model card recommends temperature 0.1, top_k 50, repetition_penalty 1.05.
- Model card positions it for data extraction, structured outputs and tool use; it does not recommend it for knowledge-intensive tasks or programming.
- Existing repository contains separate v0.1.7 / v0.1.9 / v0.2.0 WebGPU probes. v0.1.9 checks canonical tokenizer chat-template Token IDs. v0.2.0 compares greedy with model-card sampling.
- These probes are not integrated into the Zerochi core. The currently accessible Library/branch records did not provide a complete confirmed iPhone chat-quality result. Do not assume that the model was proven stable on iPhone.
- The old probe estimated ~254,965,760 bytes (about 243 MiB) for the q4f16 ONNX external weights; its implementation requested ONNX Runtime WebGPU 1.31.1.

### Priority A for quality, but deployment risk: LFM2.5-1.2B-JP-202606-ONNX
- Japanese-capable chat model, 1.17B parameters; base model card lists English and Japanese.
- Liquid AI's current published evaluation table reports JMMLU 50.7, M-IFEval (Japanese) 58.1 and GSM8K (Japanese) 56.0. These are vendor-reported benchmark results with the vendor's own zero-shot evaluation settings; they are not independent proof of casual-chat fluency. The labels and values have been checked against the current model card on 2026-12-20.
- ONNX repository lists q4f16 at approximately 744 MB, q4 at 834 MB, FP16 at 2.4 GB.
- Model card recommends temperature 0.1, top_k 50, repetition_penalty 1.05.
- This is the most directly relevant Japanese chat candidate found, but 744 MB weights plus runtime/activations make it a poor first download on the current iPhone PWA. Do not install until a separate tiny compatibility and memory feasibility test passes.

### Priority B: Qwen3-0.6B-ONNX
- Qwen3-0.6B model card describes support for 100+ languages and dialects, including multilingual instruction following.
- q4f16 ONNX weights are about 570 MB.
- A useful competitor, but not explicitly Japanese-specialized. WebGPU examples do not establish iPhone Safari ONNX Runtime compatibility.

### Future / not current deployment target: LFM3-1.7B-ONNX
- 1.73B, 16 languages including Japanese; designed for local agents, tool calls and structured outputs.
- q4f16 ONNX external weights about 1.38 GB.
- Model card demonstrates Transformers.js 4.3.2+ with WebGPU and sampling settings.
- Too large and too hardware-risky for the current iPhone PWA baseline. Any iPhone 17 Pro native-app benchmark is not evidence of iPhone 16 PWA/ONNX Runtime Web support.

### Specialized, not a general chat replacement: PLaMo 3 Translate 0.8B
- Japanese translation quality and controls for polite/plain style and glossary are its target.
- Its model card explicitly says it is translation-only and not instruction-tuned for chat or other downstream tasks.
- Do not use as Zerochi's general conversational model. It could be a dedicated translation component if that feature is later required.

## Runtime facts for the current iPhone PWA

- ONNX Runtime Web's current support table lists WASM CPU as supported on Safari iOS and WebGPU as unsupported on Safari iOS. This conflicts with the simple fact that `navigator.gpu` may exist in an environment probe: API exposure is not proof that ONNX Runtime's WebGPU execution provider works.
- Therefore, keep WASM as the known-supported runtime until an exact ORT version/provider/model test passes on the target iPhone.
- WASM multithreading requires the relevant cross-origin isolation / SharedArrayBuffer configuration. The user's previous probe showed `crossOriginIsolated=false` and `SharedArrayBuffer=false`; do not assume multiple worker threads can be enabled without server headers and a fresh probe.
- `max_new_tokens` is a hard ceiling, not a target length. A 16-token ceiling may truncate a well-formed answer, but increasing it cannot fix language competence.
- Temperature only affects generation when sampling is enabled. The current v0.9.7 adapter uses greedy decoding (`do_sample:false`) and parameters `repetition_penalty:1.15`, `no_repeat_ngram_size:3`; these should not be presented as model-card settings for LFM2.5.

## Architecture recommended for Zerochi

1. **Intent router:** deterministic JS routes for greetings, simple device commands, known project lookups, arithmetic and other stable actions.
2. **Japanese-aware retrieval:** rank existing memories by normalized phrase, Japanese word/lemma and character-bigram signals; keep source, confidence, timestamp and active state. Retrieve only the few relevant records. A Japanese morphological analyzer such as Kuromoji can improve search terms; it does not generate or repair fluent prose.
3. **Tool execution:** perform calculations/date handling/search against real sources in code. Give the model verified outputs, not a vague request to invent them.
4. **Generator adapter:** model-specific chat template, tokenizer path, generation settings and runtime. Never reuse one model's sampling settings blindly for another.
5. **Output validator:** detect empty output, echoed prompt, template markers, repetition loops, suspicious language/script ratio, wrong JSON shape and missing required fields. Script ratio is only a warning heuristic, not a fluency score.
6. **One bounded repair:** when an objective defect is detected, send concise correction instructions for one additional generation only. Do not make the same weak model the sole judge of semantic quality.
7. **Safe fallback:** if output remains malformed or nonsensical, use a short, authored Japanese fallback such as “ごめん、今のモデルではうまく答えられなかった。別の方法で確認するね。” Preserve the original output in the user's local test UI for evaluation, but do not push it into long-term memory automatically.

## Japanese evaluation plan

Build a small fixed test set (20–30 prompts) with:
- greeting and short conversation;
- everyday Japanese questions;
- explanation of a simple concept;
- multi-turn reference to a user-provided memory;
- paraphrase / Japanese nuance;
- formatting constraints;
- uncertainty and "not in memory" cases.

For every prompt, compare models using exactly documented settings. Measure:
- human-rated naturalness (1–5);
- semantic relevance / correct answer;
- instruction following;
- memory retrieval precision;
- hallucination / invented memory;
- output length and time-to-first-token / total time;
- crashes, memory use, cache misses and battery/thermal observations if available.

Do not use character length or a simple Japanese-character ratio as a proxy for quality. Keep raw answers local and include them in exported diagnostics only on explicit user action.

## Recommended development order

P0. Preserve current v0.9.6 core and vault. Never overwrite it.
P1. Use v0.9.7 as a test harness, not as the final product. Keep A/B but shorten prompts and make checker limitations explicit.
P2. Re-run the existing LFM2.5-350M canonical-tokenizer and sampler experiments on the target iPhone only if the specific probe/runtime is safe and the user agrees. Retrieve and compare the actual report before claiming success.
P3. In a separate versioned page, compare short prompt / native generation defaults / token budgets on the existing cached SmolLM2 without downloading model weights.
P4. After confirming the 350M probe, evaluate LFM2.5-1.2B-JP using a small feasibility plan first. Do not fetch its 744 MB weights until the device/runtime gate passes.
P5. Integrate the best generator behind a replaceable adapter. Keep memory/RAG, tools, validator and fallback separate from the model.
P6. Only later consider LoRA/SFT. Training requires a dataset of reviewed examples and appropriate compute; it is not an iPhone-only task. First gather user-reviewed good/bad response pairs and project-specific examples.

## Current limitations / unknowns

- The supplied v0.9.7 JSON omits actual answer strings. The precise failure mode (wrong Japanese, repetition, English leakage, prompt echo or truncated sentence) cannot be determined from counts and timing alone.
- No independent iPhone 16 pass for LFM2.5-350M WebGPU or any newer Japanese-specialized model is established by the JSON available in this task.
- ONNX Runtime Web's published Safari iOS WebGPU support remains a blocker for assuming GPU deployment.
- Vendor model-card benchmarks are informative for candidate screening, not a replacement for the target-device conversational test set.

## Official / primary sources checked (2026-12-20)

- SmolLM2-135M model card: https://huggingface.co/onnx-community/SmolLM2-135M-Instruct-ONNX
- LFM2.5-350M ONNX model card: https://huggingface.co/onnx-community/LFM2.5-350M-ONNX
- LFM2.5-1.2B-JP base model card and benchmarks: https://huggingface.co/LiquidAI/LFM2.5-1.2B-JP-202606
- LFM2.5-1.2B-JP ONNX export and file sizes: https://huggingface.co/LiquidAI/LFM2.5-1.2B-JP-202606-ONNX
- Qwen3-0.6B model card: https://huggingface.co/Qwen/Qwen3-0.6B
- Qwen3-0.6B ONNX export: https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX
- LFM3-1.7B ONNX model card: https://huggingface.co/onnx-community/LFM3-1.7B-ONNX
- PLaMo 3 Translate model card: https://huggingface.co/pfnet/plamo-3-translate-0.8b
- ONNX Runtime Web browser support: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- ONNX Runtime WebGPU EP: https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html
- Hugging Face chat templates: https://huggingface.co/docs/transformers/chat_templating
- Transformers.js tokenizer API: https://huggingface.co/docs/transformers.js/en/api/tokenizers
- Kuromoji Japanese morphological analysis: https://github.com/atilika/kuromoji
- Self-Refine paper: https://proceedings.neurips.cc/paper_files/paper/2023/hash/91edff07232fb1b55a505a9e9f6c0ff3-Abstract-Conference.html
- PFN PLaMo 3 Translate release: https://www.preferred.jp/en/news/1820

Research only. No model files were downloaded and no production core, vault, identity, or model cache was changed.
