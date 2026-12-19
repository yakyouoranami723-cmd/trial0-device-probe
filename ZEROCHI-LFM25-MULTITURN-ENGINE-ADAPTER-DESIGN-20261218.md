# Zerochi LFM2.5 multi-turn and engine-adapter design note
Date: 2026-12-18 JST
Status: design only; no Core integration or device test authorized by this note.

## 1. Purpose

The v0.1.2 probe proved the first 16-token inference. The v0.1.3/v0.1.4 single-turn 64-token device test then generated 64 tokens successfully. The v0.1.4 URL-fragment result-recovery path was exercised and restored the completed JSON after the page was loaded again. The next device gate is v0.1.5: two sequential Japanese turns in one WebGPU session, with a fresh cache for each full prompt.

This note documents the bounded v0.1.5 multi-turn experiment only. It does not change the installed PWA or Core, and does not authorize model persistence, personal-data access, or production integration.

## 2. Evidence inspected

### Actual device result — v0.1.2

The user-provided device report records:
- `status=success`, `error=null`, `modelLoaded=true`, `inferenceCount=16`.
- LFM2.5-350M-ONNX revision `d11593f`, Q4F16, ONNX Runtime Web 1.31.1, Transformers.js 4.3.2, WebGPU-only.
- Float16 cache inputs and rank-0 int64 `num_logits_to_keep=1` were accepted.
- 16 tokens generated; average 27 ms/token; model-session creation 27,020 ms.
- The output was intentionally truncated by the 16-token cap. No conclusion about full-answer quality or multi-turn behavior is drawn.

### Actual device result — 64-token single-turn test and recovery (2026-12-18)

The user-supplied report includes `recovery.restoredFromUrl=true`, `status=success`, `generatedTokens=64`, and `sessionReleaseStatus=released`. The report itself labels its version as v0.1.3; source inspection shows the v0.1.4 page had a stale internal `VERSION` constant left at the v0.1.3 value. The page was therefore v0.1.4 code with a v0.1.3 report-label bug, not the original v0.1.3 code.

Observed:
- 64/64 tokens generated; 32 prompt tokens.
- ONNX session creation: 36,606 ms.
- Generation: 12,522 ms, average 196 ms/token (about 5.1 tokens/s); first token 400 ms.
- Session release: 8 ms; total: 49,990 ms.
- User-visible Japanese output was non-empty but not a good answer to the diagnostic's original capability question; this is a runtime pass, not a Japanese conversation-quality pass.
- All reported existing-data access flags remained false.
- Recovery checkpoint count 13; last stage `completed`; all 64 tokens checkpointed; report was restored from the URL and recorded as released.
- `restoredFromUrl=true` proves that the page initialization restored the URL-fragment report. It does not by itself reveal whether the page reload was triggered automatically by iOS or manually.

Recovery interpretation: the URL-fragment transport passed its first device exercise. It does not mitigate peak model memory or identify the reload cause. The v0.1.4 report version field was mislabelled because the internal constant was not bumped; the v0.1.5 page uses its own correct version identifier.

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

Published candidate page: `trial0-lfm25-350m-webgpu-two-turn-probe-v015.html`. It keeps the 64-token single-turn result-recovery architecture and adds two sequential turns.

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

For v0.1.5, a technical pass requires:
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


## v0.1.5 two-turn probe staged — 2026-12-18 JST

- New page: `trial0-lfm25-350m-webgpu-two-turn-probe-v015.html`.
- Correct report identity: `0.1.5-lfm25-350m-webgpu-two-turn-probe`.
- Uses one ONNX Runtime WebGPU session for both turns, but initializes fresh empty float16 KV/Conv caches for each full prompt.
- Turn 1 gives the synthetic phrase `青いカモメ` and asks the model to acknowledge it.
- Turn 2 passes the exact turn-1 user prompt, the actual decoded assistant answer from turn 1, and the follow-up user question asking for the phrase.
- Each answer is capped at 24 tokens (maximum 48 generated tokens total).
- Separate outputs and timings are reported per turn; runtime success and exact passphrase recall are separate result fields.
- URL-fragment checkpoints remain enabled (start, model load, every 8 tokens, turn boundary, pre-release and post-release). A reload can restore completed/partial results.
- No Core, identity, Vault, IndexedDB, Cache Storage, OPFS, local/session storage, Firebase, backup, avatar or Service Worker access/change.
- The v0.1.5 page and static tests were added to both Pages and research branches. Research CI passed run 50266976172; Pages deployment succeeded run 50266965972. Published Pages and research page copies match at blob SHA `2d03a42df7cfea1b78bf0c846b0da4a37dac1edb`.
- Actual iPhone two-turn execution has not yet occurred.


## Conservative reload-aware two-turn plan — v0.1.6

Because the user reported another forced reload after the completed 64-token test, the 24-token-per-turn v0.1.5 test was superseded as the recommended device gate. The cause of the reload remains unknown. v0.1.4 recovery confirms the report was restored, not that WebKit memory pressure is the only cause.

v0.1.6 reduces each turn to 12 tokens (24 total) and inserts a checkpoint + result-panel update + two animation-frame yield between turns. It retains one loaded ONNX session, actual turn-1 assistant text in the second prompt, and a fresh empty float16 cache for each turn. This limits generation-side work, but model load/weights and WebGPU session footprint remain the same; therefore this is a cautious diagnostic, not a memory-pressure fix.

Validation/publication:
- Research full regression suite passed run 50267692911.
- Pages deployment succeeded run 50267682571.
- Pages and research source SHA match: `258be4f2dbc18c56a8d61e83e75085ad5466ac3e`.
- Published page: `trial0-lfm25-350m-webgpu-two-turn-probe-v016.html`.
- Actual iPhone result remains pending.


## Direct-answer control vs context recall — v0.1.7 (2026-12-18 JST)

### Motivation from actual v0.1.6 iPhone result

The iPhone report confirms two complete, non-empty inference calls in one reused WebGPU session. The second full message list was `user → assistant → user`, included the exact first-turn user prompt and the actual assistant answer, and passed the runtime path. However, turn 2 returned `覚えました` rather than the synthetic passphrase `青いカモメ`. Since the report did not include a direct-answer control, the result alone cannot tell whether the model failed to emit the Japanese phrase even when directly prompted, or specifically failed to retrieve it from preceding dialogue.

### v0.1.7 comparison design

Add one isolated direct-answer generation before the unchanged two-turn dialogue:
1. **Direct control:** a single user message contains `青いカモメ` and asks the model to repeat only that phrase.
2. **Dialogue turn 1:** the user introduces the phrase and asks for the short acknowledgement `覚えました`.
3. **Dialogue turn 2:** the complete prior user message, the model's actual turn-1 assistant answer, and a new user request are passed in the order `user → assistant → user`. The request asks for the phrase without including it in the current user message.

The three calls use the same loaded ONNX session, each with a fresh empty float16 KV/conv cache. Each is capped at 12 generated tokens (36 maximum total). No KV cache is carried between calls. Direct-answer success and dialogue recall success are reported independently. The rendered chat-template prompt is recorded for each run, along with a Boolean confirming whether the expected phrase appears in that prompt; this distinguishes missing source text from model response behavior.

This comparison is diagnostic only. If direct control passes while history recall fails, the evidence points toward weak use of prior dialogue (or the chat-template/history interaction), not a general inability to emit the phrase. If both fail, instruction following, tokenizer/model behavior or decoding quality remain candidates. If both pass, v0.1.6's failure may have been stochastic or sensitive to the exact prompt/output path. A single comparison is not sufficient to generalize model capability.

### Safety and runtime boundary

The v0.1.7 file remains a stand-alone probe. It downloads the same pinned model/runtime assets and does not read/write the Core, personal identity, Vault, encrypted turns, memories, IndexedDB, Cache Storage, OPFS, local/session storage, Firebase, model cache, backups, avatar, manifest or Service Worker. Report recovery stays in the URL fragment. Device execution remains pending; no Core integration or durable model-cache behavior is authorized by this diagnostic.


## Research review and tokenizer audit hold — 2026-12-18 JST

### New tokenizer finding

The exact Transformers.js v4.3.2 source (`packages/transformers/src/tokenization_utils.js`, SHA `30fc58ea6e45e28468ae729d2b4afbca7e76c878`) confirms:
- `encode(text, options)` defaults `add_special_tokens=true`.
- `apply_chat_template(..., { tokenize:true })` internally calls `_call(rendered, { add_special_tokens:false, ... })`.
The pinned LFM2.5 tokenizer config defines BOS `<|startoftext|>`; its chat template begins by emitting `bos_token`.

The earlier probe's two-step route (render with `tokenize:false`, then call default `encode()`) is therefore not known to be equivalent to the built-in chat-template route. The LFM2.5 model card has a split example: Python uses explicit `add_special_tokens=false`, while the browser snippet calls `encode(prompt)` with default options. This is an evidence conflict, not proof of duplicated BOS in the tokenizer's postprocessor. A narrow Token ID comparison is required.

### v0.1.8 pre-inference audit

Published `trial0-lfm25-tokenizer-audit-v018.html` to compare built-in template tokenization, manual no-special-token encoding, and default encoding for a direct prompt and the two-turn history format. It loads only the tokenizer, no ONNX runtime/session or large weights. All results are collected in the URL-fragment report. The user has not run it yet. v0.1.7 direct/context model test is intentionally held pending this audit.

### Revised inference test strategy

After the tokenizer audit:
1. Choose the tokenization path whose ID arrays match the built-in `apply_chat_template(tokenize:true)` result; use this canonical path in the next model page.
2. Re-run direct-answer, dialogue turn 1, and dialogue turn 2 within one ONNX session; use fresh per-prompt KV/Conv cache for each full-prompt call and keep the same session for all calls.
3. Keep greedy decoding as the controlled first diagnostic. Only if necessary, separately compare model-card sampling (temperature 0.1, top-k 50, repetition penalty 1.05) with a recorded seed.
4. Do not implement incremental cross-turn KV reuse until full-prompt multi-turn behavior passes.
5. After content quality and same-session stability pass, investigate durable asset storage and offline startup separately.

The complete staged gates and references are in `ZEROCHI-LFM25-RESEARCH-AND-TEST-PLAN-20261218.md`.


## v0.1.8 evidence and canonical-token input correction — 2026-12-19 JST

The iPhone tokenizer audit proves that, for the pinned LFM2.5 tokenizer and Transformers.js 4.3.2:
- `apply_chat_template(tokenize:true)` = manual `encode(renderedPrompt,{add_special_tokens:false})`;
- manual default `encode(renderedPrompt)` prepends a second BOS ID (1).
Counts were 35 vs 36 (direct), 49 vs 50 (turn 1), 84 vs 85 (three-message history).

The pinned LFM2.5 model README has a Python example with `add_special_tokens=false` but a browser example with the implicit default. The device audit resolves the behavior of the installed browser runtime: the implicit default does add a second BOS in this setup.

### v0.1.9 corrected inference experiment

The next model experiment uses the canonical built-in template tokenization directly, not manual default encoding. Before model-session initialization, it preflights direct, first-turn, and representative history prompts:
1. exactly one BOS ID, in first position;
2. identical Token IDs to explicit `add_special_tokens=false`;
3. decode with special tokens retained exactly reproduces the rendered template string.

Only after these checks pass does it load the model. Actual turn 2 is checked again with the real turn-1 assistant text. The inference experiment runs direct control + two dialogue turns in one session, each with a fresh empty KV/Conv cache, maximum 8 tokens each and 24 overall. Greedy decoding remains unchanged to isolate the input-format correction. Sampling policy comparison is deferred until after this controlled result.

The page is published as `trial0-lfm25-350m-webgpu-canonical-token-input-v019.html`; static workflow and full research suite succeeded (runs `50471227405`, `50471227409`), and Pages deployment succeeded (`50471138895`). User device execution is pending.
