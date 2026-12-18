# Zerochi LFM2.5 model-asset storage design note
Date: 2026-12-18 JST
Status: research/design only. No model asset has been written to persistent storage by this work.

## 1. Objective and current boundary

The iPhone v0.1.2 test proved real LFM2.5 Q4F16 WebGPU inference, but intentionally used network URLs and disabled the Transformers.js browser cache. The report explicitly says Cache Storage, IndexedDB, OPFS and local/session storage were not accessed. Therefore offline operation, durable storage, and model re-use after reload remain unproven.

The installed v0.8.3 PWA and Core v0.9.6 must remain unchanged while storage is researched. Do not touch:
- Existing cache `trial0-smollm135-v060`;
- Core IndexedDB database / AES-GCM Vault / identity / turns / memories;
- Service Worker, manifest, installed PWA entry, install ID, backup or avatar.

## 2. Immutable asset manifest known so far

Model ID: `LiquidAI/LFM2.5-350M-ONNX`
Revision: `d11593fd9eb408e322667926656598896c2d5ff9`
Variant: `Q4F16`

| Asset | Exact bytes | SHA-256 |
|---|---:|---|
| `onnx/model_q4f16.onnx` | 182,827 | `3012c28a119828561c90196331435d91c43c1a6ab4898ac79715585fff1dff85` |
| `onnx/model_q4f16.onnx_data` | 254,965,760 | `9256ecd417b801b441d926ebe5ead4ebf50ac1a5a0f8f7914cf60d9d6452ef69` |

The model weights file is approximately **255 MB decimal / 243.15 MiB**, not 255 MiB. Older probe copy labels used “255 MiB” as a rounded display estimate; use exact byte count and correct units in future pages. Sources:
- https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/onnx/model_q4f16.onnx
- https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/onnx/model_q4f16.onnx_data

The tokenizer files are only partially enumerated by current evidence:
- `tokenizer.json` shown as approximately 3.3 MB in the pinned repo listing;
- `tokenizer_config.json` approximately 3.27 KB;
- `config.json` approximately 1.44 KB;
- `chat_template.jinja` approximately 2.55 KB;
- `generation_config.json` approximately 136 bytes.
The exact tokenizer fetch set used by `AutoTokenizer.from_pretrained()`, each exact byte count and each digest have not yet been captured from the browser request path. Do not call the asset manifest complete.

Sources:
- https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/tree/d11593fd9eb408e322667926656598896c2d5ff9
- https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/tree/d11593fd9eb408e322667926656598896c2d5ff9/onnx

## 3. Existing PWA storage precedent

The actual installed v0.8.3 page uses Cache Storage directly:
- Existing namespace: `trial0-smollm135-v060`.
- It obtains `caches.open(CACHE)`, checks exact cached URLs, and stores a fetch `Response` with `cache.put(url, response)`.
- For the large response it passes the original body stream directly to Cache Storage; it does not call `arrayBuffer()`, `blob()`, or clone the large response first.
- It validates HTTP status, rejects opaque responses, checks a size range, then re-queries the Transformers.js ModelRegistry.
- The user's earlier device evidence reports all five old SmolLM2 model files recognized in the existing cache. This is a precedent for the current PWA's Cache API path, but that earlier large file was around 117 MB, not this 254,965,760-byte LFM2.5 weight file.

Inspected source:
`trial0-pwa-model-install-v083.html`
Pages branch blob SHA `8d68de5d2930bfe14282360668cfcfd1ef12fa46`.

This precedent supports testing a separate Cache Storage namespace. It does not prove that a 255 MB response will be stored successfully on this iPhone.

## 4. ONNX Runtime loading options

Official ONNX Runtime Web documentation states:
- The model graph may be supplied as a URL, ArrayBuffer or Uint8Array.
- Each `externalData` entry's `data` may be a URL, Blob or Uint8Array.
- A cached ONNX graph and external weight Blob can therefore be supplied without changing the Core's encrypted database.
Source: https://onnxruntime.ai/docs/tutorials/web/large-models.html

Candidate load path if a verified cache later exists:
1. Read the small graph response from the dedicated cache and pass its bytes as a Uint8Array to `InferenceSession.create()`.
2. Read the external weight response from the same cache as a Blob.
3. Supply that Blob to `externalData: [{ path: 'model_q4f16.onnx_data', data: weightBlob }]`. The internal ONNX path must continue matching the graph's external-data location; do not rename it.
4. Keep the existing WebGPU-only provider, pinned runtime, ConstantFolding workaround and float16 cache initialization.

This is an API-supported design hypothesis, not yet tested on the user's Safari build.

Memory caveat: ONNX Runtime Web's browser loader materializes external-data files below 1 GB into a Uint8Array during session creation. A cached Blob removes repeat network transfer, but does not eliminate the transient ~243 MiB weight buffer or GPU upload/memory peak. Source implementation discussion:
https://github.com/microsoft/onnxruntime/issues/29455

## 5. Storage choice: current recommendation

### First candidate — a dedicated Cache Storage namespace

Proposed name (not yet created):
`trial0-lfm25-350m-q4f16-d11593f`

Why:
- Matches the existing PWA's demonstrated large-response storage approach.
- Cache API can store the response stream without the application first materializing the entire 243 MiB weight file in JavaScript memory.
- ONNX Runtime accepts Blob data for external weights.
- Separate cache name and immutable URL keys make the model asset namespace explicit and avoid overwriting the old SmolLM2 cache.

Future install transaction proposal:
1. Show an explicit user-start gate and the **exact** total manifest size.
2. Read `navigator.storage.estimate()` and `navigator.storage.persisted()` for diagnostics only; never label `quota - usage` as free disk space.
3. Confirm the pinned revision, file list, expected sizes and SHA-256 values.
4. Fetch each file with CORS, validate status/type/headers, and stream the response directly into the new cache.
5. On interruption, do not mark the model ready and do not auto-retry; preserve already completed files and inspect them on a later explicit run.
6. Verify every file's byte size. Integrity digest strategy remains open: `crypto.subtle.digest()` is not a streaming interface and hashing a large Blob via `arrayBuffer()` adds a further full-size buffer. Prefer a verified streaming digest path or a separately justified integrity method before production use.
7. Only after every file passes verification, write a small manifest/commit marker into this new cache and mark the model ready.
8. Re-open the cache and re-check all expected entries before starting inference.
9. Never delete or rename other `trial0-*` caches as cleanup.

### Second candidate — OPFS

The user's iPhone capability report only confirms OPFS API presence. It did not create, write, read back, close, or delete a file. OPFS is a valid later candidate, but the exact Safari 26.6 PWA write path and large-file behavior are not device verified. WebKit's published OPFS overview describes the origin-private storage lifetime as matching other site storage and notes that synchronous access handles are Worker-only. Source:
https://webkit.org/blog/12257/the-file-system-access-api-with-origin-private-file-system/

Do not select OPFS merely because the API object exists. A separate harmless temporary-file read/write round-trip probe is required before any full model write. Any test must operate only in a newly created Trial Zero test directory/file and clean up only that exact temporary item.

### Why not the existing IndexedDB Vault

Core IndexedDB stores encrypted identity, turns, and memories. Large binary model files do not belong in that personal-data store. ONNX Runtime docs demonstrate IndexedDB as one possible source, but this project should keep model assets separate from personal records and backup/recovery. Do not add model weights to the Core Vault or encrypted backup.

## 6. Safari storage policy — what the current evidence means

The user’s iPhone report previously measured:
- origin usage 162,137,184 bytes (~154.6 MiB);
- reported quota 41,231,686,042 bytes (~38.4 GiB).

These are origin storage estimate values, not free device disk, RAM, or guaranteed writable capacity.

WebKit's published policy states:
- Safari/Home Screen web apps have an origin quota and overall quota; the quota is an upper limit, not a guarantee.
- Quota exhaustion can throw `QuotaExceededError`.
- Default storage is best-effort and may be evicted; WebKit normally evicts by origin, not by individual Cache Storage cache name.
- A Home Screen web app has the same quota class as Safari browser use.
- `navigator.storage.persisted()` checks persistence mode; `navigator.storage.persist()` can request persistent mode and WebKit applies heuristics, including Home Screen app status.
Source: https://webkit.org/blog/14403/updates-to-storage-policy/

Important consequence: a distinct LFM2.5 cache name prevents our application from accidentally mutating the SmolLM2 cache, but it does **not** isolate it from origin-wide eviction. Under WebKit origin-level eviction, other data for this same origin may be affected too. Persistent-mode protection is also origin-level.

Do not automatically call `navigator.storage.persist()`. The request changes the persistence treatment for the entire origin, including the Core's identity/Vault and existing cache, not only the new model. Before such a request, the user must be told this scope and explicitly choose it. First inspect the current `persisted()` state read-only.

Sources:
- https://webkit.org/blog/14403/updates-to-storage-policy/
- https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria

## 7. Offline requirements not yet included in the model-only experiment

Even after storing the graph and weights, the current v0.1.2/v0.1.3 page is not offline-ready:
- ONNX Runtime WebGPU JS bundle is dynamically imported from jsDelivr.
- Matching ORT Asyncify WASM factory and binary are loaded from jsDelivr.
- Transformers.js 4.3.2 module is imported from jsDelivr.
- Tokenizer/config assets are fetched from Hugging Face.
- The page itself is served from GitHub Pages.

A complete offline path must pin and separately cache or same-origin-host all required runtime modules, WASM files, tokenizer files and model files. Safari's ordinary HTTP cache is not a durable asset store and is not controlled by the probe. Do not claim offline capability from the current successful inference.

## 8. Staged validation plan — only after model behavior gates

1. Complete the user-run v0.1.3 64-token test.
2. If stable, run the isolated two-turn model/session test described in `ZEROCHI-LFM25-MULTITURN-ENGINE-ADAPTER-DESIGN-20261218.md`.
3. Then run a read-only storage status inspection: cache names, persisted state, usage/quota estimates; do not write anything.
4. Test OPFS with one small disposable file in a new isolated test directory: create, write bytes, close if applicable, reopen, read/compare, delete only that exact test file/directory. This does not authorize a large model write.
5. Decide whether Cache Storage or OPFS is the better large-weight backend based on actual iPhone evidence. Cache Storage is the current first candidate because of the existing PWA precedent and Blob support.
6. Before a real model cache write, require a complete immutable asset manifest, explicit size/transfer warning, rollback plan, expected checksum plan and user start approval.
7. Test large-file store/reopen independently from inference; only later combine them.
8. Integrate into Core only after these gates pass and source review confirms no existing personal records, cache, backup or avatar are changed.

## 9. Explicit non-goals

This note does not:
- download or store any additional model/runtime assets;
- create the proposed cache name;
- create or write any OPFS file;
- request persistent storage;
- modify existing model caches, IndexedDB, Vault, identity, turns, memories, backups, Service Worker, manifest, PWA or avatar;
- claim the model can now work offline.


## Revision-pinned repository root files / tokenizer packaging

A refreshed Hugging Face tree check at the pinned ONNX repository revision lists these root files:
- `tokenizer.json` — 3.3 MB
- `tokenizer_config.json` — 3.27 kB
- `config.json` — 1.44 kB
- `chat_template.jinja` — 2.55 kB
- `generation_config.json` — 136 bytes
- `README.md` — 11 kB
- `LICENSE` — 10.6 kB
- `.gitattributes` — 1.95 kB

The model's separate `chat_template.jinja` defines system-message extraction, role blocks using `<|im_start|>` / `<|im_end|>`, and the assistant generation prefix. The current v0.1.2 runtime did successfully call `tokenizer.apply_chat_template()`, which proves the tested load path has a usable template in that environment. However, it does not reveal the exact request set or byte-level tokenizer/config assets that should be copied for a fully offline deployment.

Therefore:
- Keep the asset manifest explicitly marked incomplete until browser network requests or library source establish the precise fetch set and exact bytes/checksums.
- Do not assume `generation_config.json` is required by the manual greedy ONNX loop; its use should be justified by the actual integration path.
- Preserve the separate chat template in any local bundle until its loader behavior has been verified offline.

Sources:
- Pinned repository tree: https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/tree/d11593fd9eb408e322667926656598896c2d5ff9
- Pinned chat template: https://huggingface.co/LiquidAI/LFM2.5-350M-ONNX/blob/d11593fd9eb408e322667926656598896c2d5ff9/chat_template.jinja
- Transformers.js AutoTokenizer and chat-template API: https://huggingface.co/docs/transformers.js/en/api/tokenizers


## Transformers.js v4.3.2 cache scope clarification — 2026-12-18 JST

Inspected the exact `@huggingface/transformers` 4.3.2 source:
- `packages/transformers/src/env.js`, SHA `5b00064c3805417de7c615500587de32ec79e58f`.
- `useBrowserCache` defaults to Cache API availability.
- `useWasmCache` defaults to Cache API or filesystem availability.
- `cacheKey` defaults to `transformers-cache`.
- `useCustomCache` defaults false.

Important scope distinction:
- `env.useBrowserCache` controls the Transformers.js loader's own Cache API use for assets fetched through Transformers.js (for example tokenizer/config assets).
- The current LFM2.5 probe imports ONNX Runtime directly from jsDelivr and passes explicit ONNX graph/external-weight URLs to `InferenceSession.create()`. Those direct ORT URL fetches must not be assumed to be stored by the Transformers.js cache toggle.
- The probes explicitly set `hf.env.useBrowserCache=false`; this intentionally avoids application-level Cache API writes, but it also means tokenizer files are not intentionally persisted by Transformers.js.
- The current model weight remains fetched directly by ORT from Hugging Face. A future dedicated Cache Storage/OPFS implementation is needed if we want controlled graph/weight reuse. The ONNX Runtime `externalData.data` field accepts URL, Blob, or Uint8Array, and the official large-model guide documents Cache API/OPFS for model assets.

This reinforces the separation between (a) durable files and (b) live ONNX session state: an asset cache can reduce repeated network transfer but cannot preserve the live WebGPU session across page/process termination.

Sources:
- https://github.com/huggingface/transformers.js/blob/4.3.2/packages/transformers/src/env.js
- https://onnxruntime.ai/docs/tutorials/web/large-models.html
- https://onnxruntime.ai/docs/tutorials/web/deploy.html
