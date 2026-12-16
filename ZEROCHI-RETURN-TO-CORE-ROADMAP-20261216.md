# Trial Zero return-to-core work record
Date: 2026-12-16 JST
Status: device handoff prepared; no model download, no production data change.
Branch used for staging: `work/zerochi-model-preflight-20261216`
Published site branch reviewed: `trial0-v0.2.1-diagnostics`

## Source-based purpose reset
Reviewed the user's project documents:
- `ライメイとゼロち_統合開発説明書.md` (2026-11-18/19), especially §5–§8.
- `Raimei_Research_Before_Prototype_Procedure_v1.0_20261205.md`.
- `Raimei_Document_Sync_Rule_v1_20261203.md`.
- `00_統合研究開発白書_20261122.md`.
- Current Pages `index.html`, `sw.js`, `manifest.webmanifest`.
- Core v0.9.1 implementation audit, backup/restore test files, and v0.9.2-v0.9.6 device logs.
- User's v0.9.3-v0.9.6 device diagnostics and correction history.

Confirmed from project source:
- Trial Zero is an individual AI companion/test subject with independent ID, persona, settings, conversation history, long-term memory, permissions, audit and recovery. It is not just a model-on-iPhone demo.
- The first user-facing MVP is an independent PWA on iPhone 16, developed from Chromebook; local/offline operation is a target, not yet proven.
- Model weights are not the individual. The model is replaceable; individual data must persist independently.
- Long-term memory, recent history, full logs, and retrieved knowledge are separate information classes.
- It can observe permitted Light/Oto interactions and propose append-only shared knowledge; must not directly edit/delete existing Light/Oto memory.
- Body Perception C is predict → act → observe actual movement/state → compare → adjust; the current body hooks do not yet constitute persistent autonomous learning.
- Autonomous self-improvement/OD, monitoring and Light/Oto links are later-stage goals, not completed current features.
- The user's 2026-12-05 working rule explicitly requires research → inspect actual source material → hypothesis/acceptance criteria → small prototype → independent test → review/documentation. File count/version bumps alone are not progress.

## Corrected interpretation of recent drift
- The recent work over-focused on tiny model tuning and then wllama/Qwen model selection before current PWA navigation and device capability were reliably established.
- The v0.9.2-v0.9.6 results show the SmolLM2 path can execute short generations but is not suitable for normal Japanese dialogue. They do not determine the final architecture.
- wllama/Qwen3-WBD remains a research candidate only. It is not a selected production model and must not define the project. No more model downloads or inference changes until the existing app/core baseline and real device constraints are checked.
- The earlier jsDelivr link was a static file CDN path. In the user's app/browser it displayed HTML source as text instead of rendering a webpage. This was a distribution mistake; the device test must be delivered as a normal GitHub Pages page through the existing PWA navigation.
- The previous diagnostic page v0.2 was still framed around wllama-specific features. It is retained as research history only, not the user's next step.

## Immediate recovery task
A new generic, read-only v0.3 browser capability page has been prepared. It checks:
- secure context, iOS standalone/PWA state and current Service Worker controller;
- WASM, SIMD, exception handling, JSPI and relaxed SIMD;
- Worker, SharedArrayBuffer, cross-origin isolation and WASM multithreading;
- OPFS API presence and read-only storage estimate;
- WebGPU API plus actual Adapter/Device acquisition followed by Device.destroy().
It does not perform model inference, fetch model/runtime files, create or write IndexedDB/OPFS/Cache Storage data, request persistent storage, register/update Service Worker, or access personal app data.

## Current staged release
- Candidate file: `trial0-browser-capability-probe-v03.html`.
- Test: `tests/zerochi-browser-capability-probe-v03.test.mjs`.
- The current Pages home has been restructured in staging to place this single action at the top and collapse old model experiments / old Phase 0 diagnostic under a historical section.
- Candidate Service Worker shell cache version is v14; prior shell caches remain. Only the new static page is added to shell precache.
- Manifest `id`, `start_url`, `scope`, `display` remain unchanged.
- The new page has a same-site return-to-home link and no second PWA install flow.

## Test and deployment boundaries
- The v0.3 probe's standalone static test and the research branch full Node test suite pass in GitHub Actions.
- These tests do not constitute iPhone/Chromebook runtime evidence.
- Pages deployment is a separate operation; only the deployment run can confirm GitHub Pages publication.
- No model downloaded. No inference executed. No model cache, IndexedDB, encrypted Vault, backup data, individual ID, GLB, or main branch changed.
- The existing Pages branch will be updated only with the new static page + same-origin home link + Service Worker shell version bump in one atomic commit. This keeps the current PWA identity and lets the existing home screen app navigate to a rendered HTML page, avoiding the jsDelivr raw-file problem.

## Next user-device action after verified deployment
1. iPhone 16: open the existing Trial Zero Home Screen PWA (do not reinstall or use a separate app), tap the top card "端末実行環境チェック v0.3", run it, copy JSON.
2. Chromebook: open the same GitHub Pages home in Chrome, tap the same top card, run it, copy JSON.
3. Paste both JSON reports here.
4. No Qwen or other model download until results are interpreted and the next experiment is deliberately scoped.
