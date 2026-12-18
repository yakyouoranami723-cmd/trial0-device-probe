# Zerochi LFM2.5 probe result-recovery design
Date: 2026-12-18 JST
Status: isolated diagnostic implementation; awaiting iPhone verification.

## Trigger
The user reports that the v0.1.3 64-token probe appears to finish, but the iPhone immediately forces a page reload before the result JSON can be copied. The exact OS cause is not yet proven. Plausible explanations include WebKit WebContent termination under memory pressure, WebGPU/runtime cleanup pressure, or a browser/PWA lifecycle reload.

Source inspection confirms that v0.1.3 holds the report only in JavaScript memory and writes it to the DOM only after awaiting `session.release()` in `finally`. It has no recovery path if the document is destroyed before or after that point.

## Design
New isolated page: `trial0-lfm25-350m-webgpu-probe-v014.html`.

- Keep the same pinned LFM2.5-350M Q4F16 model revision, ORT WebGPU and Transformers.js versions, float16 cache inputs, int64 `num_logits_to_keep`, WebGPU-only execution, ConstantFolding workaround, and 64-token bound.
- Checkpoint the report into the current page URL fragment (`#trial0-result=`) at test start, immediately before model download/session creation, after session load, every eight generated tokens, on error, immediately before session release, and after release.
- Restore that diagnostic JSON during page initialization if Safari reloads the page.
- If the last checkpoint says the inference was still running, mark the restored result as interrupted and expose the last completed token count/partial decoded text.
- If the inference completed but session release was not checkpointed, preserve the inference result while explicitly marking release status unverified.
- Show the result and enable copy/download before awaiting session release; give Safari two animation frames to paint the result.
- Add an explicit clear button that removes only the result fragment from the URL.
- The report is only in the URL fragment. No localStorage, sessionStorage, IndexedDB, Cache Storage, OPFS, Firebase, Core, identity, Vault, turns, backups, model cache, Service Worker, manifest, or avatar are read or written.
- Warn that sharing the URL also shares the diagnostic report. The fragment is not part of normal HTTP requests, but it remains visible in the browser URL/history.

## Limits
This is a recovery mechanism, not a memory-pressure fix. If the browser kills the WebContent process, the URL checkpoint should make the latest saved report retrievable when the page is reopened at the same URL. It does not prove the exact reason for the reload or reduce the model's peak memory footprint. If iOS discards the full standalone app session and returns to the original PWA start URL instead of reloading the current document URL, the fragment may not be retained; this requires real-device verification.

## Acceptance criteria
1. Static tests confirm that URL checkpoints are written before session release and at bounded token intervals.
2. Published page and research page have matching source SHA.
3. On the actual iPhone, a test run either completes normally or, after a forced reload, restores an interrupted/complete report with last checkpoint metadata.
4. The restored report can be copied or downloaded after reload.
5. All existing Core/Vault/model cache/backup/avatar safeguards remain unchanged.
