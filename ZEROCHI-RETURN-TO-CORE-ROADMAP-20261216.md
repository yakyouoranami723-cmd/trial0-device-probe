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

## Published recovery release
- Candidate file: `trial0-browser-capability-probe-v03.html`.
- Test: `tests/zerochi-browser-capability-probe-v03.test.mjs`.
- Published Pages branch: `trial0-v0.2.1-diagnostics`.
- Published commit: `a052da7a12aada26082c33532e0a01a6aa0bce58`.
- Pages deployment run `49723166016`: SUCCESS. The build, artifact upload and deployment jobs all completed successfully.
- Published route: `https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-browser-capability-probe-v03.html`.
- The existing Pages home has a single current action at the top and collapses old model experiments / old Phase 0 diagnostic under a historical section.
- Service Worker shell cache version is v14; prior shell caches remain. Only the new static page is added to shell precache.
- Manifest `id`, `start_url`, `scope`, `display` blob remains identical (`28895fa519965bffd840bceee19abd5f1d58b6e3`).
- New page and home entry were deployed atomically. The route is an HTML page under the existing Pages origin/scope, not a raw-file CDN response. The browser rendering still needs the user's real device confirmation.
- Full research-branch regression suite run `49722989082`: SUCCESS (`node --test tests/*.test.mjs`).

## Test and deployment boundaries
- The v0.3 probe's standalone static test and the research branch full Node test suite pass in GitHub Actions.
- These tests do not constitute iPhone/Chromebook runtime evidence.
- Pages deployment is a separate operation; only the deployment run can confirm GitHub Pages publication.
- No model downloaded. No inference executed. No model cache, IndexedDB, encrypted Vault, backup data, individual ID, GLB, or main branch changed.
- Published branch update was done in one atomic Git commit containing only `index.html`, `sw.js`, and the new diagnostic HTML. This keeps the current PWA identity and lets the existing Home Screen app navigate to the HTML page, avoiding the jsDelivr raw-file problem.

## Next user-device action after verified deployment
1. iPhone 16: open the existing Trial Zero Home Screen PWA (do not reinstall or use a separate app), tap the top card "端末実行環境チェック v0.3", run it, copy JSON.
2. Chromebook: open the same GitHub Pages home in Chrome, tap the same top card, run it, copy JSON.
3. Paste both JSON reports here.
4. No Qwen or other model download until results are interpreted and the next experiment is deliberately scoped.


## User-device gate (now ready)
The next user operation is deliberately limited to two no-download capability reports.

1. iPhone 16: open the already-installed Trial Zero Home Screen app. If the old home screen is still visible, close and reopen that same app once so Service Worker v14 can become active; do not reinstall, clear site data, or create another icon. Tap the top card **端末実行環境チェック v0.3（モデルDLなし）**.
2. Press **端末環境を検査する**. It checks capabilities and creates/releases a WebGPU Device if available; it does not load a model, run a compute shader, write OPFS/IndexedDB/Cache Storage, or register a Service Worker.
3. Press **診断JSONをコピー** and paste it into the current conversation.
4. Chromebook: open the existing GitHub Pages home in Chrome, use the same top card, and paste its JSON separately.

Do not open the old Phase 0 diagnostic. Do not open v0.9.2-v0.9.6, Apple Shortcuts, the model-preflight page, or download Qwen. The only required result now is the two browser/device reports.

## What happens after those reports
The sequence is:
1. Confirm whether the existing PWA/standalone context differs from ordinary browser context.
2. Decide the smallest shared runtime strategy based on actual iPhone + Chromebook capability reports.
3. Re-audit v0.9.1 Core identity, encrypted history/memory, cache gating, backup/restore and avatar boundaries against real-device usage.
4. Only then decide whether a local model, on-device OS model adapter, or separate device runtime should be tested. No architecture decision is made from model-card claims alone.
5. Validate a complete model/runtime manifest, storage headroom and rollback path before any model download.

The model is not the product. The persistent individual is the product/test subject. Keep that principle visible in every next decision.
