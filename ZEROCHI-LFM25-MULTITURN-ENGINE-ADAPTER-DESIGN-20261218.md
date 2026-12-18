# Zerochi LFM2.5 multi-turn and engine-adapter design note
Date: 2026-12-18 JST
Status: design only; no Core integration or device test authorized by this note.

## 1. Purpose

The v0.1.2 probe proved that the pinned LFM2.5-350M Q4F16 ONNX model can execute real autoregressive inference through ONNX Runtime WebGPU on the user's iPhone Safari 26.6 PWA. v0.1.3 is currently the next device gate: extend the same single-turn output cap from 16 to 64 tokens.

This note prepares the next stage only. It does not assume v0.1.3 passes, does not change the installed PWA or Core, and does not authorize any model persistence, personal-data access, or production integration.

## 2. Evidence inspected

### Actual device result — v0.1.2

The user-provided device report records:
- `status=success`, `error=null`, `modelLoaded=true`, `inferenceCount=16`.
- LFM2.5-350M-ONNX revision `d11593f`, Q4F16, ONNX Runtime Web 1.31.1, Transformers.js 4.3.2, WebGPU-only.
- Float16 cache inputs and rank-0 int64 `num_logits_to_keep=1` were accepted.
- 16 tokens generated; average 27 ms/token; model-session creation 27,020 ms.
- The output was intentionally truncated by the 16-token cap. No conclusion about full-answer quality or multi-turn behavior is drawn.

### Exact pinned model configuration

The pinned `config.json` at revision `d11593fd9eb408e322667926656598896c2d5ff9` records hidden size 1024, 8 KV heads, 16 layers, convolution cache length 3, `use_cache=true`, and maps `q4f16` KV cache dtype to `float16`. Source:
https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/config.json

The same model-card export's chat template uses ChatML-like role blocks. It removes the leading system message into a system block, retains subsequent user/assistant messages as separate role blocks, closes each with `<|im_end|>`, and adds an assistant generation prefix when requested. Source:
https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/chat_template.jinja

The current model card lists generation suggestions temperature 0.1, top-k 50 and repetition penalty 1.05. The v0.1.2/v0.1.3 probes use greedy argmax deliberately, to reduce variation while diagnosing the runtime. The model card also cautions that the model is not recommended for knowledge-intensive tasks or programming. Sources:
https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX
https://huggingface.co/LiquidAI/LFM2.5-350M

Important context-length discrepancy: the base-model card states 32,768 tokens, while the pinned ONNX export config shows `max_position_embeddings=128000`. Do not treat the larger export field as a validated device context limit. All upcoming diagnostics must remain short and bounded; actual long-context capacity is untested.

### Existing Trial Zero Core boundary

The existing published `trial0-zerochi-core-v096-plain-wasm-16tokens.html` implements:
- `ENGINE_ADAPTERS` with `cache(profile)`, `load(profile)`, `generate(instance, messages, options)`, and `release(instance)`.
- `contextMessages(message)`, which constructs a system message, includes the most recent completed LLM turn pair(s) according to `PROFILE.contextPairs`, adds relevant active user-entered memory as explicitly labelled facts, and appends the current user message.
- A Core generation flow that persists a pending turn before inference and saves the completed answer afterward.
- IndexedDB-backed AES-GCM encrypted records for identity, turns and memories. The probe's in-memory inference cache is not the Core's long-term memory.

The inspected Core file is on the Pages branch; SHA `fdad43748d2608bf191e53d5003dbf568e69eb61`.

A historical isolated CPU two-turn test (`trial0-two-turn-cpu-v070.html`) also passed prior user/assistant content back as a full `messages` array to the second generation call. It is evidence for the conversation-message shape only, not proof of LFM2.5 WebGPU multi-turn behavior. File SHA `5d1e8704ac3a6cc9598e4349104aadbd2650c10f`.

## 3. Proposed multi-turn inference contract

### Message source of truth

The Core's encrypted turn records and approved memory records remain the source of truth. The model is a replaceable inference engine, not the owner of the individual's identity or persistent memory.

For every generation:
1. The Core supplies a complete bounded `messages` array (system + retained completed dialogue pairs + latest user message).
2. The tokenizer applies the pinned model's chat template with `add_generation_prompt=true`.
3. The resulting full prompt is encoded.
4. A **fresh empty KV/conv cache** is initialized for this prompt.
5. The ONNX session performs prefill and autoregressive decoding, updating only this generation's cache.
6. The decoded answer is returned to the Core, which stores it as the completed turn in its existing encrypted store.
7. The per-generation cache and temporary prompt tensors are discarded. They are never written to IndexedDB, OPFS, Cache Storage, Firebase or backups.

### Session lifetime

The ONNX `InferenceSession` holds the loaded model/graph and may be reused for a small number of turns in one foreground session. The cache object is sequence-specific and must **not** be reused across independent full-prompt generation calls. The second turn should rebuild its full chat template from the supplied message history and start with a new empty cache.

This intentionally prefers correctness and a clean memory boundary over optimizing incremental KV reuse. The cost is that each turn reprocesses the bounded full prompt. Reusing one loaded session can avoid paying the observed ~27-second model-session initialization cost again between adjacent turns. This is a hypothesis for a later device test, not yet established.

### Adapter mapping

A future isolated ORT adapter can map to the current Core interface without changing the identity/Vault design:
- `cache(profile)`: verify only the exact immutable model/runtime assets required by the selected ORT profile; this requires a separately designed durable-asset policy and must not assume Transformers.js pipeline cache APIs apply.
- `load(profile)`: create the ONNX Runtime WebGPU `InferenceSession`, after an explicit user-start gate and model-asset verification.
- `generate(instance, messages, options)`: build the full prompt, create fresh per-call cache, run bounded inference, return decoded text and diagnostics.
- `release(instance)`: release the ONNX session and all retained runtime handles.

No adapter should read or write Core identity, Vault key, turn store, memory store, avatar, or backup. The Core remains responsible for constructing the message history and persisting the answer.

## 4. Next device experiment — only after v0.1.3 passes

Candidate next file: `trial0-lfm25-350m-webgpu-two-turn-probe-v015.html`. Do not create/publish it until the v0.1.3 report shows a stable 64-token single-turn run.

Proposed bounded test:
- Load the same pinned Q4F16 model/runtime once, using the explicit start gate.
- Turn 1: a synthetic Japanese test fact, e.g. a unique passphrase `青いカモメ`, with a request for a very short acknowledgment.
- If turn 1 yields non-empty text, construct turn 2 using the exact three-message sequence: user-1, assistant-1 (actual decoded answer), user-2 asking for the earlier passphrase.
- Apply the same chat template to the entire sequence. Initialize a new empty cache for turn 2, but reuse the still-live ONNX session.
- Cap each answer (e.g. 16–24 tokens); keep the total prompt tiny.
- Record turn outputs separately, token timings, prompt token counts, cache dtype, inference count, session creation/release and whether the expected synthetic phrase is present in turn 2.
- Release the session after turn 2 or on any failure. Do not auto-retry.
- Keep the test entirely in page memory; no transcript persistence or any access to Core storage.

Separate the results into two dimensions:
1. **Runtime success:** both `session.run()` loops complete, produce non-empty output and release cleanly.
2. **Context recall:** the second decoded answer contains the synthetic phrase.
A runtime pass with failed context recall is not a multi-turn quality pass. A context-recall pass does not prove broad Japanese reasoning.

## 5. Acceptance gates and stop conditions

Do not proceed from v0.1.3 to the two-turn test if:
- the page is terminated, the WebGPU device/session is lost, generation errors, or fewer than a usable number of tokens are produced;
- the output is empty or the report does not show session release;
- the user reports abnormal heating, severe slowdown, or instability.

For the future v0.1.4, a technical pass requires:
- two inference loops in one loaded model session;
- first and second outputs non-empty;
- no missing-input or float dtype errors;
- second prompt token count and fresh-cache reset are recorded;
- the expected synthetic phrase can be evaluated separately;
- session release succeeds;
- all existing personal-storage access flags remain false.

Even after this pass, production integration remains blocked on:
- Japanese response quality across varied prompts;
- repeated sessions and longer foreground operation;
- resource/thermal margin and Safari lifecycle recovery;
- reliable model-asset persistence, offline use, integrity verification and rollback;
- integration tests against the actual Core without modifying the user's existing personal data;
- review of the model license and intended distribution/use constraints.

## 6. Explicit non-goals

This work does not:
- change or overwrite the installed v0.8.3 PWA or v0.9.6 Core;
- change the Service Worker, manifest, install ID, Core identity, IndexedDB, encrypted Vault, existing SmolLM cache, backup or avatar;
- store model weights or KV cache as personal memory;
- select LFM2.5 as the final production model;
- claim offline operation, long-context support, autonomy, learning, or self-improvement.

## 7. Source links

- Pinned ONNX config (including Q4F16 float16 KV cache): https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/config.json
- Pinned ONNX chat template: https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/chat_template.jinja
- ONNX model card and browser WebGPU inference example: https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX
- Base model card (context length, generation guidance and task caveats): https://huggingface.co/LiquidAI/LFM2.5-350M
- ONNX Runtime WebGPU guide: https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html


## Sequence update — 2026-12-18 JST

The user's v0.1.3 report collection was interrupted by an apparent immediate forced reload after the 64-token test. The cause is not yet proven, and this is a stability/recovery blocker rather than evidence that multi-turn inference passed or failed.

The next device step has therefore been reordered:
1. Run the isolated v0.1.4 result-recovery probe first. It keeps the same single-turn 64-token bound, adds URL-fragment checkpoints and post-reload restoration, and does not access persistent app storage.
2. Only after v0.1.4 demonstrates that its result survives the observed reload and can be copied/recovered should the two-turn experiment proceed.
3. The planned two-turn page is now v0.1.5, not v0.1.4.

No Core integration is authorized by this sequence change.
