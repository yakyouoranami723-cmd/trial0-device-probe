# Zerochi Conversation Engine Research Map
Date: 2026-12-20
Status: research only; no production code or user data changed.

## Goal

The first milestone is not autonomous reasoning. It is a usable Japanese conversation loop: understandable short answers, relevant follow-ups, stable context, and graceful handling when the model cannot answer.

## 1. What the latest experiment tells us

The user-provided v0.9.7 A/B run used the same SmolLM2-135M model for both paths:
- WASM / q4f16; cached model files 5/5; no model download.
- Baseline: 4,822 ms, 14 characters.
- Thinking route: 11,599 ms, 13 characters.
- Thinking route retrieved zero memories; one prior conversation pair included.
- Two generations total.

This proves the controller ran, not that Japanese generation improved. The model card for SmolLM2 says the family primarily understands and generates English. A longer Japanese system prompt cannot add the missing Japanese linguistic competence. Keep this model as a baseline or narrow utility candidate, not as the final Japanese conversation model.

## 2. Model / provider routes worth keeping open

### A. Apple on-device model through Shortcuts
Apple's Foundation Models framework exposes on-device text generation, structured output and tool calling. Apple documents an approximately 3B-parameter AFM Core with a 4K token context on iOS 26; iPhone 16 is listed as a compatible device. Japanese is included among Apple Intelligence supported languages, subject to device and locale availability.

The Foundation Models API itself is a native Swift API, not callable directly from a JavaScript PWA. However, the existing repository already has a PWA-to-Shortcuts probe. It verifies the existing Trial Zero marker, launches a user-created Shortcut, asks only fixed non-private Japanese and English questions, and asks the user to paste results back. The Shortcut must explicitly use the On-Device option, not Cloud or Extension Model.

Apple documents x-callback-url for Shortcuts: the caller can provide an x-success URL and receive a result parameter containing the Shortcut's text output. This creates a plausible automatic round trip:
PWA → Shortcuts → Use Model (On-Device) → x-success callback → PWA.
The automatic callback loop is not yet verified. Test only generic prompts first; investigate callback return, PWA focus restoration, URL length, escaped multiline output, and cleanup of answer text from the URL. Do not pass private memory or identity information to a cloud model.

Advantages: no new 255–744 MB model download; target device provides a stronger system-managed generator; plausible fastest way to compare Japanese quality.
Tradeoffs: requires a Shortcut and app switching; system model can change with OS updates; no custom weights or fine-tuning; bridge behavior must be proven; model choice must remain On-Device for the intended privacy profile.

### B. LFM2.5-350M ONNX
- 350M parameters, Japanese among nine listed languages.
- Official sampling suggestion: temperature 0.1, top_k 50, repetition_penalty 1.05.
- The model card positions it especially for extraction, structured output and tool use; it does not recommend it for knowledge-intensive tasks or programming.
- Existing Zerochi probes already cover tokenizer audit v0.1.8, canonical Token ID input v0.1.9, and greedy versus model-card sampling v0.2.0.
- Existing q4f16 external weights are roughly 255 MB. The exact format matters; q4, q4f32, q4f16 and q8 have differing weight sizes and activation/cache formats.
- These probes are independent from Zerochi Core. The currently reviewed records do not prove stable conversational use on the user's iPhone. Obtain the actual device-side report and answer text before declaring success.

### C. Qwen3-0.6B
- 0.6B parameters; model card reports 100+ languages and multi-turn / instruction following capability.
- ONNX q4f16 weights roughly 570 MB.
- Qwen's recommended settings are version and mode specific. The official Qwen3 guidance gives non-thinking settings such as temperature 0.7, top_p 0.8, top_k 20 for relevant Qwen3 variants and warns against greedy decoding in thinking mode because it can cause degraded performance and repetitive outputs.
- A useful multilingual comparator, but not a Japanese-specialized model. Do not copy its sampler settings into other models.

### D. LFM2.5-1.2B-JP-202606
- 1.17B parameters; explicitly a Japanese-capable chat model.
- Vendor's current benchmark table reports JMMLU 50.7, M-IFEval (JA) 58.1 and GSM8K (JA) 56.0. The vendor describes these as zero-shot results with its evaluation settings; they are not a direct casual conversation naturalness score.
- The ONNX q4f16 format is listed around 744 MB in its export README; the main repository also lists multi-gigabyte file chunks depending on variant. Verify the exact selected file layout and download size before planning storage.
- It is the strongest Japanese-specific open-model candidate identified, but too large to download to the iPhone PWA before a separate feasibility test.

### E. TinyLM v3.1 Japanese 1B SFT
- Japanese-focused 1B instruction-tuned variant exists, with a 2,048-token context and a published evaluation setup.
- The examined model card uses Safetensors / BF16 and a Transformers loading path; an iPhone-ready ONNX/Transformers.js build was not established in this research.
- Interesting for Japanese style and future fine-tuning research, not a drop-in PWA model.
- The 1.5B-A500M Japanese MoE SFT model has 1.46B total / 480M active parameters, custom implementation, and trust_remote_code requirement. Active parameters do not eliminate total weight-storage or conversion requirements.

### F. Cloud model API
A remote model can remove local model-size and runtime limits and is a practical route to stronger Japanese chat. However, it changes the privacy and offline assumptions, requires network access, provider setup, and may incur cost. Keep this as an optional, explicitly approved future mode rather than silently introducing a paid dependency. Do not send Zerochi's private vault to an external provider without a deliberate data boundary.

### G. Native iOS / Core ML / MLX
Native Swift with Apple's Foundation Models or a Core ML / MLX-converted model may access device-specific acceleration more directly than a browser PWA. The current project does not have a Mac/Xcode workflow, so this is a longer-term route, not a short-term implementation assumption.

## 3. Browser runtime facts that change model selection

ONNX Runtime Web's official browser table lists WASM CPU as supported on Safari iOS, but WebGPU as unsupported on Safari iOS. A browser probe showing navigator.gpu does not prove the ONNX Runtime WebGPU provider is supported.

The user's earlier environment probe showed crossOriginIsolated=false and SharedArrayBuffer=false. ONNX Runtime Web multithreaded WASM requires cross-origin isolation. Therefore:
- Keep WASM CPU as the proven runtime baseline until an exact model/runtime test succeeds.
- Do not assume multiple WASM threads are available.
- Do not assume a WebGPU demo on Chrome or desktop proves Safari iPhone support.
- Float16 model state/cache may be a poor fit for CPU execution. ONNX Runtime performance guidance recommends checking quantization format and notes CPU float16 limitations; test a model's actual graph and operator support rather than choosing by disk size alone.
- A Worker/Proxy Worker may keep the UI responsive but does not automatically make inference faster.
- COOP/COEP headers can enable cross-origin isolation and SharedArrayBuffer, but require careful CORS/CORP handling for every external CDN/model asset. A hosting migration or origin change can split existing PWA storage; do not change the current origin as an experiment without a separate migration plan.

## 4. Program-side approaches: what each can genuinely improve

### Dialogue manager / state machine
Track whether the user is greeting, asking a follow-up, requesting an explanation, asking about memory, or requesting a tool action. Keep the current topic and unresolved references. Use deterministic Japanese responses for simple, predictable turns; reserve the LLM for open-ended language tasks. This improves turn-taking reliability but does not create new linguistic knowledge.

### Model-specific prompt and chat template
Keep system instructions concise. Use each model's actual tokenizer and chat template, including the correct assistant-generation prefix and special tokens. Count prompt tokens. Avoid a large universal thinking prompt with duplicated instructions. A tokenizer/template mismatch can corrupt otherwise good generation.

### Conversation context management
Do not pass the entire transcript blindly, and do not reduce context to only one turn without testing follow-up behavior. Keep a small recent window plus a compact, explicit current-topic state. Retrieve older information only when needed. Research on Lost in the Middle shows relevant information can be missed when buried in long context, so more history is not automatically better.

### Japanese memory retrieval / RAG
Use exact phrase matching, normalized forms, aliases, title boosts and Japanese character bigrams first. Later test a Japanese morphological analyzer such as Kuromoji to map conjugated forms to a common base form. A multilingual embedding model can add semantic retrieval, but requires another model and more storage/compute.
RAG improves access to facts and personal context; it does not by itself make the generator write natural Japanese.

### Deterministic tools
Use JavaScript or trusted services for arithmetic, dates, exact project status and structured lookup. Let the model phrase validated results instead of inventing them. Keep tool outputs typed and source-backed.

### Output checker, one repair, and fallback
Detect empty outputs, prompt echo, model template markers, repetition loops, invalid structured output and obvious script mismatch. These are heuristic warnings, not Japanese fluency scoring.
For a specific objective defect, allow at most one short repair generation. If it still fails, present a natural authored fallback such as: 「ごめん、今のモデルではうまく答えられなかった。別の方法で確認するね。」 Keep failed drafts local for review; never add malformed output to long-term memory or training data automatically.
Self-Refine research reports improvements with stronger models, but the result is not established for 135M/350M models. A weak model may be a weak critic too.

### Sampling / decoding
There is no universal best temperature. Greedy decoding is repeatable but some model cards warn of repetition or degraded output. Compare model-specific sampler settings, EOS/stop handling, repetition penalties and token limits independently.
The current 16-token cap can truncate an otherwise reasonable answer, but raising it does not create Japanese fluency. no_repeat_ngram_size and repetition_penalty can also harm language depending on tokenizer and task. Test each parameter with actual answer text.

### Candidate reranking
Generate multiple outputs and select one with a separate scorer or human preference. It costs extra model calls, latency, heat and battery. A small model judging its own outputs may repeat its mistakes. Not a first-stage fix.

### Structured outputs
JSON schemas or grammar constraints help tool arguments and machine-facing outputs. They do not guarantee natural prose or semantic correctness. Use them for internal tool calls, not every user-facing message.

## 5. Training and improvement after conversation works

- SFT: curate reviewed Japanese prompt/answer pairs to teach a style, domain, or response format.
- LoRA / QLoRA: learn small adapter weights instead of updating the whole base model, but training still needs external compute and a compatible base model.
- DPO / preference learning: use pairs of preferred and dispreferred answers after gathering reliable human feedback.
- Distillation: use a stronger teacher model to create examples, then train a smaller student.
- Memory is not training. Keep personal/project facts in a versioned memory system with source, confidence, date and approval. Do not treat every conversation as automatic model learning.

First build a quality-reviewed example set. Do not train on unreviewed Zerochi generations.

## 6. Shared Japanese conversation test suite

Use the same 20–30 prompts on all candidates:
1. natural greeting and short turn-taking;
2. everyday Japanese question;
3. simple concept explanation;
4. follow-up that refers to the previous answer;
5. memory recall with both present and absent facts;
6. clarification for ambiguous references;
7. multi-step request;
8. explicit uncertainty / unknown information;
9. Japanese paraphrase and nuance;
10. short-form length and formatting constraints.

Score actual answers for:
- naturalness (human rating 1–5);
- relevance and semantic correctness;
- multi-turn coherence;
- instruction following;
- factuality and invented memories;
- memory retrieval precision and appropriate abstention;
- output length;
- time-to-first-token and total latency;
- interruptions, crashes, storage and runtime stability.

The current diagnostics JSON lacks the actual generated strings. Character count and script ratio cannot diagnose whether an answer was malformed Japanese, English leakage, prompt echo, repetition or premature EOS. The test harness should display actual text and export it only on explicit user action.

Benchmark caveats:
- JMMLU, M-IFEval-JA, GSM8K-JA, JFBench and llm-jp-eval test different things. Do not compare scores across different benchmark suites.
- Vendor benchmark claims are useful for screening, not a substitute for target-iPhone natural conversation evaluation.
- Human pairwise preference tests are necessary for naturalness.

## 7. Current option matrix

| Route | Conversation potential | iPhone PWA fit | Main caveat |
|---|---|---|---|
| SmolLM2-135M controller | Low as Japanese writer | Already runs | English-centric |
| LFM2.5-350M ONNX | Medium / uncertain | Existing probe; WASM result unproven | Vendor emphasizes structured/tool tasks |
| Qwen3-0.6B ONNX | Medium / promising | 570 MB and runtime unproven | Multilingual, not JP-specialized |
| LFM2.5-1.2B-JP ONNX | High potential | Large; browser feasibility unclear | Do not download before compatibility gate |
| TinyLM v3.1 JP 1B SFT | High research interest | No inspected browser-ready ONNX artifact | Conversion/runtime work |
| Apple On-Device Shortcuts | High practical candidate | iPhone 16 / iOS 26 system route | Bridge round-trip untested |
| Cloud API | Potentially high | Easy web integration | Privacy, internet and cost |
| Native iOS / Core ML / MLX | Potentially high | Native app, not present PWA | Mac/Xcode and app work |
| SFT / LoRA / DPO | Future style/domain improvement | Not iPhone-only | Requires reviewed data and compute |

## 8. Recommended order of research, not a final selection

1. Retrieve actual outputs from the existing LFM2.5 tests and Apple Shortcut probe if available.
2. Run the same fixed Japanese conversation set through current SmolLM2 and Apple On-Device Shortcut. Keep the Apple model selection explicitly On-Device.
3. Extend the Apple Shortcut probe with x-callback result return, retaining manual paste as fallback. First test only non-private prompts.
4. Re-run the existing LFM2.5-350M tokenizer and sampler comparisons on the target iPhone, if the current probe is safe and the weight cache is already present. Do not re-download the model.
5. Add Qwen3-0.6B only as a separate feasibility test after runtime and storage review.
6. Study the LFM2.5-1.2B-JP and TinyLM 1B variants without transferring their large weights.
7. Select a generator only after the shared test suite compares actual answer text.
8. Keep the PWA's identity, memory, dialogue manager, tools and validator independent of the selected model.

## 9. Preservation and privacy

- Do not overwrite v0.9.6 Core.
- Do not migrate, erase or rewrite the current IndexedDB vault, identity marker, encryption keys or model cache.
- Do not fetch a large model merely because it is a candidate.
- Do not send private memory to Cloud/Extension Model in Apple Shortcuts.
- Do not store prompts or outputs in URL query strings or diagnostics unless necessary and user-approved; clear x-callback result text from the URL after handling.
- Keep the existing PWA origin and home-screen icon unchanged.

## 10. Primary sources

Models:
- SmolLM2-135M: https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct
- LFM2.5-350M: https://huggingface.co/LiquidAI/LFM2.5-350M
- LFM2.5-350M ONNX: https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX
- Qwen3-0.6B: https://huggingface.co/Qwen/Qwen3-0.6B
- Qwen3 generation settings: https://qwen.readthedocs.io/en/stable/getting_started/quickstart.html
- LFM2.5-1.2B-JP: https://huggingface.co/LiquidAI/LFM2.5-1.2B-JP-202606
- LFM2.5-1.2B-JP ONNX: https://huggingface.co/LiquidAI/LFM2.5-1.2B-JP-202606-ONNX
- TinyLM v3.1 Japanese 1B SFT: https://huggingface.co/nagohachi/tiny-lm-v3.1-japanese-1b-sft

Apple:
- Foundation Models framework: https://developer.apple.com/documentation/foundationmodels
- Model availability: https://developer.apple.com/documentation/foundationmodels/detecting-available-apple-foundation-models
- Supported languages: https://developer.apple.com/documentation/foundationmodels/supporting-languages-and-locales-with-foundation-models
- Shortcuts Use Model: https://support.apple.com/guide/shortcuts/use-apple-intelligence-in-shortcuts-tpg3vrvwmclv/ios
- Shortcuts x-callback-url: https://support.apple.com/en-ie/guide/shortcuts/apdcd7f20a6f/ios
- Run Shortcut by URL: https://support.apple.com/en-euro/guide/shortcuts/apd624386f42/ios

Runtime / research:
- ONNX Runtime Web support: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- ONNX Runtime Web performance diagnosis: https://onnxruntime.ai/docs/tutorials/web/performance-diagnosis.html
- ONNX Runtime Web flags and session options: https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html
- Hugging Face chat templates: https://huggingface.co/docs/transformers/main/chat_templating
- Transformers.js tokenizer: https://huggingface.co/docs/transformers.js/en/api/tokenizers
- Kuromoji: https://github.com/atilika/kuromoji
- RAG: https://arxiv.org/abs/2005.11401
- Lost in the Middle: https://arxiv.org/abs/2307.03172
- Self-Refine: https://arxiv.org/abs/2303.17651
- MemGPT: https://arxiv.org/abs/2310.08560
- Generative Agents: https://arxiv.org/abs/2304.03442
- LoRA: https://arxiv.org/abs/2106.09685
- QLoRA: https://arxiv.org/abs/2305.14314
- JFBench: https://github.com/pfnet-research/jfbench

Research only. This document does not change the production Core, model weights, vault or caches.
