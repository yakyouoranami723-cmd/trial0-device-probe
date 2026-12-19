# Trial Zero / LFM2.5 research-led test plan
Date: 2026-12-19 JST
Status: v0.1.8 tokenizer audit and v0.1.9 canonical-token inference test have completed on the iPhone. v0.1.9 passed input/runtime/direct-answer gates but failed the synthetic context-recall gate under greedy decoding. v0.2.0 model-card sampler comparison is published and awaits the next user-device run. No model asset cache or Core integration is authorized by this plan.

## Executive decision

Keep v0.1.7 retired. The v0.1.8 iPhone audit confirmed duplicate BOS on the old default-encode path. The corrected v0.1.9 iPhone run then passed canonical tokenization, model load, WebGPU inference and direct answer, but returned the prior acknowledgment instead of the passphrase on turn 2. Since the v0.1.9 test intentionally used greedy decoding while the pinned model card specifies sampling, the next step is a controlled same-prompt decoder comparison in v0.2.0. Do not conclude that the model has no context capability until that comparison is reviewed.

The overall method changes from “make another probe page for every question” to:
1. research official model/runtime behavior and inspect the exact pinned source;
2. run cheap, narrow audits without loading the LLM whenever possible;
3. combine model behavior checks into one bounded session;
4. retain that loaded session across user turns inside the eventual app lifetime;
5. design and validate asset persistence separately from inference;
6. only integrate with Core after the preceding gates pass.

## 1. Environment and device evidence

Actual target: iPhone 16, iOS 26.6, Safari 26.6, installed standalone v0.8.3 PWA. Development is performed from the separate GitHub/Chromebook workflow; the Chromebook is not the inference target.

Previously supplied actual-device evidence:
- Safari PWA was secure-context and standalone.
- Apple WebGPU adapter obtained, `shader-f16` advertised, `maxBufferSize=1 GiB`.
- LFM2.5-350M-ONNX Q4F16 ran actual `session.run()` iterations on this device.
- v0.1.2 completed 16 generated tokens; v0.1.4 code completed 64 tokens; v0.1.6 completed two turns (8 tokens total) and released the session.
- v0.1.6 did not trigger a user-observed forced reload in that run.
- v0.1.6 turn 2 received `user → assistant → user`, including the actual assistant answer from turn 1, but returned `覚えました` rather than the expected `青いカモメ`.
- Existing Core/identity/Vault/history/IndexedDB/Cache Storage/OPFS/local/session storage/Firebase/backups/avatar/Service Worker access flags remained false in the supplied model-probe reports.

Platform nuance:
- WebKit states Safari 26.0 added WebGPU support on iOS/iPadOS and that ONNX Runtime and Transformers.js work with Safari 26.0.
- The current ONNX Runtime browser support matrix still lists WebGPU as unsupported for iOS Safari. This is a documentation/matrix discrepancy; do not make a blanket compatibility claim from that table. The real-device result is direct evidence that this exact app/runtime/model path ran on this iPhone.
- Device success does not establish production stability, thermal margin, or support for every ONNX operator/model.

References:
- https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
- https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- Actual iPhone reports are recorded in `ZEROCHI-MODEL-PREFLIGHT-WORKLOG-20261216.md`.

## 2. Important tokenizer finding — hold v0.1.7

Exact pinned implementation inspected:
- Transformers.js tag: `4.3.2`.
- File: `packages/transformers/src/tokenization_utils.js`.
- Source blob SHA: `30fc58ea6e45e28468ae729d2b4afbca7e76c878`.
- `PreTrainedTokenizer.encode()` defaults `add_special_tokens=true`.
- `apply_chat_template(tokenize=true)` internally calls the tokenizer with `add_special_tokens=false`.
- Pinned LFM2.5 `tokenizer_config.json` defines BOS token `<|startoftext|>`, and the chat template begins by emitting `bos_token`.

Relevant source links:
- https://github.com/huggingface/transformers.js/blob/4.3.2/packages/transformers/src/tokenization_utils.js
- https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/tokenizer_config.json

The existing v0.1.6/v0.1.7 probes use:
`apply_chat_template(... tokenize:false)` followed by `tokenizer.encode(prompt)`.
That means the default `add_special_tokens=true` path is used after a template which already contains BOS text. It may produce a different token sequence than the intended chat-template route; whether a duplicate BOS is actually injected depends on the pinned tokenizer backend/postprocessor. Do not label the failed recall as a model-only issue until this has been checked.

There is also a documentation inconsistency:
- LFM2.5 Python example uses `tokenizer.encode(prompt, add_special_tokens=False)`.
- The model card's browser snippet currently shows `tokenizer.encode(prompt)`.
- The v4.3.2 source confirms the two calls have different options, and `apply_chat_template(tokenize=true)` deliberately disables special-token additions.
Therefore perform the direct Token ID comparison on-device before changing the generation path. Do not assume the model card's browser snippet is proof that the default path is optimal.

## 3. Model loading, session reuse, and the different kinds of cache

Keep these concepts separate:

1. **Network/browser HTTP cache:** may reduce repeated transfer, but is browser-managed and not a durable application guarantee.
2. **Transformers.js Cache API:** stores files fetched through Transformers.js model loading. In v4.3.2, `env.useBrowserCache` defaults to Cache API availability; `useWasmCache` and `cacheKey` are also exposed. The probes explicitly set `hf.env.useBrowserCache=false`.
3. **ONNX graph/weights asset cache:** the current probe passes explicit graph and external-weight URLs directly to `InferenceSession.create()`. Do not assume the Transformers.js cache setting automatically caches those separately supplied ORT URLs. A deliberate asset loader/cache must be designed for the graph and `.onnx_data`.
4. **ONNX InferenceSession:** loaded model/runtime state in the current page's process. One session can be reused for multiple inference calls; it is released when the test ends or the page/process is lost. A file cache does not preserve the live WebGPU session across reloads.
5. **KV/Conv cache:** temporary sequence state used during autoregressive token generation. It is updated across tokens within one response. In the current correctness-first full-history method, every new assistant turn starts with a fresh empty KV/Conv cache and re-encodes the complete bounded conversation.
6. **Conversation history / long-term memory:** persistent, user-owned records managed by Trial Zero Core. These are not interchangeable with model weights or inference KV cache. The model remains a replaceable inference engine; Core owns identity, encrypted turns and approved memories.

Session strategy:
- During one active app session, load one ONNX `InferenceSession`, reuse it for all user turns, and release it only when the engine is intentionally unloaded.
- Do not re-create the session for each message.
- A page reload/process termination loses the live session; the next active session must reconstruct it. A persistent model asset cache can avoid network transfer, not session initialization.
- First preserve full-prompt + fresh-per-turn-cache correctness. Incremental cross-turn KV reuse is a later optimization after basic conversational quality and cache lifecycle are verified.

References:
- https://onnxruntime.ai/docs/tutorials/web/large-models.html
- https://huggingface.co/docs/transformers.js/api/env
- https://github.com/huggingface/transformers.js/blob/4.3.2/packages/transformers/src/env.js
- https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html

## 4. Generation and performance methodology

Current diagnostics use deterministic greedy argmax. That is useful for repeatable debugging, but it is not identical to the LFM2.5 model-card recipe, which lists temperature 0.1, top-k 50, and repetition penalty 1.05.

Plan:
- Keep greedy decoding for the first corrected direct-vs-history diagnostic so the comparison is controlled and repeatable.
- If the corrected prompt format passes the direct control but still fails history recall, conduct a later, separately labelled comparison against the model-card sampling policy. Use an explicitly seeded PRNG if determinism is required; record that the seed is a diagnostic measure.
- Do not compare quality scores from different decoding settings as if they were the same test.
- Do not enable graph capture, IO binding, or other optimizations in the first corrected diagnostic. The decoder has dynamic prompt/sequence shapes; graph capture is model/shape dependent. First obtain stable baseline behavior.
- Add ORT CPU/WebGPU profiling only if a timing bottleneck needs localization. Current timing fields already separate tokenizer load, session creation, and per-token inference.

Model-card reference:
- https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX

Performance references:
- https://onnxruntime.ai/docs/tutorials/web/performance-diagnosis.html
- https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html

## 5. Model asset cache and offline requirements

Exact pinned ONNX model:
- Model: `LiquidAI/LFM2.5-350M-ONNX`
- Revision: `d11593fd9eb408e322667926656598896c2d5ff9`
- Variant: Q4F16
- External weights: 254,965,760 bytes = about 243.15 MiB
- Graph: 182,827 bytes
- Tokenizer JSON: approximately 3.3 MB; config/template files are additional.
- The complete exact tokenizer/runtime fetch manifest is not yet complete.

ONNX Runtime Web officially documents that:
- model files can be cached with Cache API or OPFS to avoid fetching them again after page refresh;
- the external-data `data` field can accept a URL, Blob or Uint8Array;
- the graph's internal external-data path must match the actual `path` field passed to ORT.
This supports a later isolated asset cache, but does not mean the current probe has one.

Recommended order:
1. Finish inference/tokenizer behavior gates first.
2. Run a read-only storage inventory (cache names, `navigator.storage.estimate()`, `persisted()`) without changing storage.
3. Test a disposable small file in a new dedicated Cache Storage cache and/or OPFS test directory; verify write, reopen, readback, and delete only the test object.
4. Build a complete immutable manifest for the graph, weights, tokenizer/config/template, Transformers.js module and all required ORT WebGPU/WASM assets. Record sizes, revisions and checksums.
5. Test large asset storage and reopen independently from inference. Avoid `arrayBuffer()` on a large weight file during download; prefer a streamed Cache API response path where possible.
6. Only then combine cached asset loading with session creation and verify a cold-start cache hit.
7. Verify true offline startup separately: page shell, tokenizer, graph, external weights, Transformers.js JS modules, ORT WebGPU bundle, WASM factory and WASM binaries must all be locally available. A cached model alone does not make the current CDN/Hugging Face based test offline.

Storage-risk boundary:
- WebKit storage eviction is origin-based; a new Cache Storage namespace separates application keys but does not isolate that namespace from origin-wide eviction.
- Home Screen PWA and Safari use the same origin quota class. `estimate()` is only an estimate, not guaranteed free capacity.
- Do not automatically call `navigator.storage.persist()`: persistent mode is origin-wide and can affect Core identity/Vault and other app data on this origin.
- Do not modify or delete existing `trial0-smollm135-v060`, Core IndexedDB, encrypted Vault, Service Worker, manifest, backups, identity or avatar.

References:
- https://onnxruntime.ai/docs/tutorials/web/large-models.html
- https://onnxruntime.ai/docs/tutorials/web/deploy.html
- https://webkit.org/blog/14403/updates-to-storage-policy/
- https://developer.mozilla.org/en-US/docs/Web/API/Cache
- https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria

## 6. Revised staged test plan and acceptance gates

### Gate 1 — tokenizer-only audit (completed on iPhone)

Page: `trial0-lfm25-tokenizer-audit-v018.html`

- Loads only Transformers.js 4.3.2 and the pinned tokenizer/config/template.
- Does not import ONNX Runtime, create an ONNX session, or request the 243.15 MiB model weight file.
- Compares:
  A. `apply_chat_template(tokenize:true)`;
  B. `apply_chat_template(tokenize:false)` then `encode(add_special_tokens:false)`;
  C. the current manual `encode()` default path.
- Runs against direct-control, turn-1, and representative turn-2 history shapes.
- Reports the rendered prompt, Token ID arrays, BOS counts and exact equality results.
- Pass criterion: A and B must match for all three samples. C is documented as matching or differing; use the canonical A/B-equivalent route for the next inference test.
- No model weights, ONNX runtime, Core/personal storage, or persistent Cache API writes.

### Gate 2 — corrected canonical-token model test (completed; context recall did not pass)

Prepare one independent page and one ONNX session. In the same session, run:
1. direct-answer control (passphrase appears in the current user prompt);
2. turn 1 introduces phrase and obtains actual assistant answer;
3. turn 2 sends the exact `user → assistant → user` history and requests the phrase.

- Use canonical chat-template Token IDs from Gate 1.
- v0.1.9 kept greedy decoding and capped each of its three generations at 8 tokens (24 maximum total). Its direct-answer control passed, but turn-2 recall returned `覚えました` rather than `青いカモメ`.
- Start each full-prompt call with a fresh cache. Reuse the ONNX session.
- Store the exact rendered prompt and message role list for each run in the report.
- Score runtime success, direct answer, and history recall separately.
- Keep URL-fragment-only report recovery.
- Pass criterion for runtime: all three calls complete, non-empty outputs, session release succeeds.
- Pass criterion for direct control: output contains `青いカモメ`.
- Pass criterion for history recall: turn 2 output contains `青いカモメ`.
- Do not infer durable memory from this synthetic in-context recall task.

### Gate 3 — decoder-profile comparison (v0.2.0 published; iPhone run pending)

Because v0.1.9 turn-2 recall failed, v0.2.0 compares the same prepared turn-2 token IDs in one reused ONNX session: greedy once, then model-card settings (temperature 0.1, top-k 50, repetition penalty 1.05) twice with fixed PRNG seeds. Each trial gets a fresh empty KV/Conv cache. The sampler follows the pinned browser example's repetition-penalty, temperature, top-k and softmax sequence; a deterministic seeded PRNG replaces `Math.random` for reproducibility. Interpret this as a decoder-profile check, not as a quality benchmark.

### Gate 4 — same-session multi-turn stability

After content tests pass, run a bounded several-turn sequence in one page/session, measuring:
- one session creation;
- per-turn prompt token count;
- per-turn first-token/mean-token latency;
- generated tokens and EOS;
- session release after all turns.
No repeated session creation per user message. Do not deliberately push the phone to memory/thermal failure. Stop at unexpected heat, visual instability, or repeated reloads.

### Gate 5 — read-only storage and runtime inventory

Inspect only:
- existing Cache Storage names;
- current origin usage/quota estimate;
- `navigator.storage.persisted()` status;
- whether OPFS read/write APIs are present.
No writes, no cache deletion, no origin persistence request.

### Gate 6 — disposable storage test (requires explicit user approval)

Test a newly named, small disposable Cache Storage and/or OPFS object. Verify round-trip contents and delete only that object. Because WebKit eviction is origin-wide, explain the shared origin risk before a later large model write.

### Gate 7 — complete model asset install and reload test

Only after manifest, checksums, cleanup/rollback and storage capacity diagnostics are ready. Use a new model-specific cache namespace; never mutate the old SmolLM cache. Store and reopen the full model separately from ORT session load. Test a cold start after a real page/process restart.

### Gate 8 — offline and Core integration

Verify all page/runtime/tokenizer/model assets work offline. Only then connect the engine adapter to the existing Core interface (`cache/load/generate/release`). Core remains sole owner of identity, encrypted turns and approved memories. No model session/KV cache is written into the Vault or user backup.

## 7. Historical tokenizer-audit artifact and current device action

v0.1.8 page:
`trial0-lfm25-tokenizer-audit-v018.html`

Branches:
- Pages: `trial0-v0.2.1-diagnostics`
- Research: `work/zerochi-model-preflight-20261216`

Pages and research files were fetched after publication and match at blob SHA:
`5d75ca7b1260f671a2b1d9b66d9e8e12ff09dc2f` (13,518 characters).

Static test:
`tests/zerochi-lfm25-tokenizer-audit-v018.test.mjs`

GitHub Actions run:
`50270357216` — completed successfully.

Gate 1 is complete; the v0.1.8 run was returned and reviewed. v0.1.7 remains retired. **Current next device action:** use the existing v0.8.3 PWA's same-page filename field to open `trial0-lfm25-350m-webgpu-sampler-compare-v020.html`, run once while online, and return its JSON. This will fetch the model weights again unless Safari's HTTP cache supplies them.


## v0.1.8 iPhone tokenizer audit result — 2026-12-19 JST

The user supplied a complete iPhone report from `trial0-lfm25-tokenizer-audit-v018.html`. Status was success and no ONNX runtime/model-weight download occurred.

Observed across all three prompt shapes (direct answer, dialogue turn 1, and user-assistant-user turn 2):
- `apply_chat_template(tokenize:true)` exactly matched manual `encode(renderedPrompt,{add_special_tokens:false})`.
- Manual default `encode(renderedPrompt)` differed by exactly one token.
- The default path produced BOS token ID 1 twice; the template path and no-special path produced BOS token ID 1 once.
- Token counts: direct 35 canonical vs 36 default; turn 1 49 vs 50; turn 2 84 vs 85.
- Rendered prompts each contain the BOS text exactly once. Canonical token-ID decode round-trips to the rendered prompt.
- Timing: Transformers.js import 45 ms; tokenizer load 874 ms; total audit 936 ms.
- No ONNX Runtime import, ONNX session creation, model weight URL request, Cache Storage, IndexedDB, OPFS, local/session storage, Firebase, Core, identity, Vault, backup, avatar or Service Worker access.

This confirms the v0.1.6 manual default `tokenizer.encode(prompt)` generated an extra BOS token for these exact model/runtime/browser inputs. It is a concrete input-format bug and a plausible contributor to the failed context recall, but it does not prove it was the only cause.

Pinned model README at revision `d11593fd9eb408e322667926656598896c2d5ff9` has inconsistent examples: its Python sample explicitly calls `tokenizer.encode(prompt, add_special_tokens=False)`, while its browser sample calls `tokenizer.encode(prompt)`. The iPhone v0.1.8 audit confirms that, in the pinned Transformers.js 4.3.2 runtime used by this app, the latter browser-style call adds a second BOS. Therefore the next inference page uses `apply_chat_template(tokenize:true)` as canonical source of Token IDs and compares it against the explicit no-special encoding before model load.

References:
- Pinned model README: https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/README.md
- Transformers.js tokenizer API: https://huggingface.co/docs/transformers.js/api/tokenizers
- Exact v4.3.2 implementation: https://github.com/huggingface/transformers.js/blob/4.3.2/packages/transformers/src/tokenization_utils.js

## Corrected inference diagnostic v0.1.9 — 2026-12-19 JST

Created `trial0-lfm25-350m-webgpu-canonical-token-input-v019.html` in both Pages and research branches.

Key changes:
- Uses `tokenizer.apply_chat_template(messages,{add_generation_prompt:true,tokenize:true,return_tensor:false,return_dict:false})` to produce the actual inference Token IDs.
- Before requesting ONNX model weights, builds direct-control, turn-1 and representative turn-2 prompts. Each must have exactly one BOS token, its token IDs must match manual `encode(renderedPrompt,{add_special_tokens:false})`, and decoding with special tokens retained must reproduce the rendered template string. Any failure aborts before model-session creation.
- Actual turn 2 is prepared and checked again using the actual assistant response from turn 1.
- Keeps the pinned Q4F16 model revision, ORT WebGPU 1.31.1, Transformers.js 4.3.2, float16 cache, int64 scalar `num_logits_to_keep=1`, ConstantFolding workaround and greedy decoding unchanged.
- One ONNX session performs three generations: direct answer, turn 1, turn 2. Each generation has an independent fresh empty KV/Conv cache.
- Reduced each generation cap to 8 tokens, maximum 24 total, following the successful v0.1.6 iPhone two-turn test which had no user-observed reload.
- Keeps URL-fragment recovery and no Core/personal-storage access.
- The user subsequently ran v0.1.9 on iPhone on 2026-12-19; the observed result is documented below.

Static publication/verification:
- v0.1.9 HTML Pages and research branches match at blob SHA `1ecd5b50957a8d86d3827471c5717af21d9625f4` (29,495 characters).
- Pages page commit: `3096fb5fc2b8bb3439970c1bcfe20cd03671c570`.
- Research page commit: `aa24625fc836ac0a74cff15a5e5a5a504127cfdb`.
- Test file current blob SHA: `0ca05f04871112fe8056912061b1cdc8aaaf3495`.
- Initial CI run `50471147205` failed because one static-test assertion expected a nonexistent object-literal spelling (`inputIds: prepared.inputIds`) while the implementation correctly assigns `const inputIds = prepared.inputIds`. The assertion was corrected; the model page itself was not changed by this test repair.
- Corrected dedicated test workflow `50471227405` completed successfully; the full research-branch test suite `50471227409` also completed successfully.
- GitHub Pages deployment run `50471138895` succeeded.
- Actual iPhone execution remains pending. Use the existing v0.8.3 PWA same-page filename field with `trial0-lfm25-350m-webgpu-canonical-token-input-v019.html`. No PWA reinstall or data clearing.


## v0.1.9 iPhone result — 2026-12-19 JST

The user supplied a complete report from `trial0-lfm25-350m-webgpu-canonical-token-input-v019.html` (version `0.1.9-lfm25-350m-webgpu-canonical-token-input`), completed at 2026-12-19 09:35:54Z.

**What passed**
- Canonical tokenizer preflight passed for all three prompt shapes. `apply_chat_template(tokenize:true)` matched manual `encode(add_special_tokens:false)`; one BOS token was present; decoding the token IDs reproduced each rendered prompt.
- Model session was created successfully using the pinned LFM2.5-350M-ONNX revision, Q4F16, ONNX Runtime Web 1.31.1, Transformers.js 4.3.2 and WebGPU.
- The Apple WebGPU adapter was obtained and advertised `shader-f16`; `maxBufferSize` was reported as 1 GiB.
- Direct control returned exact `青いカモメ`.
- Turn 1 returned `覚えました`.
- Turn 2 completed without runtime error and produced non-empty output.

**What did not pass**
- The actual user-assistant-user history contained the original passphrase and the real turn-1 assistant response, but turn 2 returned `覚えました`, not `青いカモメ`.
- Therefore `contextRecallPassed=false`. The fact that the prompt contains the passphrase is not itself evidence of retrieval.
- This is an in-context synthetic recall test; it is not a test of durable memory or long-term identity.

**Performance and reload observation**
- Model-session creation: 34,826 ms.
- Total probe time: 36,293 ms.
- Three generations produced 14 tokens total; reported mean per-token time was 49 ms and aggregate generation time 682 ms.
- Session release completed in 3 ms.
- The user reports a forced page reload after copying the JSON. The supplied JSON itself shows all three checks completed, 14 token checkpoints, final stage `completed`, and session release `released`. The copy handler in v0.1.9 only invokes `navigator.clipboard.writeText`; it does not call page navigation or reload. The cause of the reload remains unknown. The report does not include `restoredFromUrl=true`, so do not claim that the report proves successful URL-fragment restoration after reload.

Safety boundary remained intact: no Cache Storage, IndexedDB, OPFS, local/session storage, Firebase, Core, identity, Vault, conversation history, existing model cache, backup, avatar or Service Worker modification was accessed.

## v0.2.0 decoder-profile comparison — 2026-12-19 JST

The pinned LFM2.5-350M-ONNX README at revision `d11593fd9eb408e322667926656598896c2d5ff9` specifies `temperature=0.1`, `top_k=50`, and `repetition_penalty=1.05`. The v0.1.9 diagnostic had intentionally used greedy argmax to isolate tokenization; it therefore did not yet test the model-card decoder profile.

Created `trial0-lfm25-350m-webgpu-sampler-compare-v020.html` on both the Pages and research branches. It:
- Preserves v0.1.9 canonical tokenization checks and the same pinned model/runtime.
- Runs direct control and turn 1, then uses the exact same prepared turn-2 Token ID sequence for three independent generations: greedy, model-card sampler with seed A, model-card sampler with seed B.
- Reuses one ONNX session for five bounded generations, with fresh empty KV/Conv caches per generation.
- Caps each generation at 8 tokens and the total at 40 tokens.
- Implements repetition penalty, temperature scaling, top-k truncation and softmax sampling as in the pinned browser sample; a seeded Mulberry32 PRNG makes both sampler trials repeatable.
- Keeps the no-Core/no-personal-storage boundary and URL-fragment result checkpoint mechanism.
- Does not install model files into persistent storage and does not integrate with Core.

Publication:
- Research and Pages page blob SHA: `74a0a07a524e312b53a8b84a4c0f60a7a15cb6b6`.
- Research page commit: `9e1363d8b1f60da305f2dbd78de2ba966ef04dad`.
- Pages commit: `9674130239ae36c27fde5f1f6e10a2d5fb11f389`.
- Static test: `tests/zerochi-lfm25-sampler-compare-v020.test.mjs`.
- Dedicated workflow: `.github/workflows/verify-zerochi-lfm25-sampler-compare-v020.yml`.
- Initial run `50471928286` began against the first page write before the corrected source was pushed; do not use it as proof of the final page. A corrected page update then triggered a fresh dedicated run `50472006866` and full research suite `50472006867`. Dedicated CI run `50472006866` and full research suite run `50472006867` both completed successfully. The Pages and research branch HTML blobs match. The direct GitHub Pages URL could not be independently opened by the research environment, so actual iPhone launch remains the final delivery check.
