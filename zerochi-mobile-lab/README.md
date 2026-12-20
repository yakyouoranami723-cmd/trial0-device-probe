# Zerochi Mobile Lab v0.1

This is the primary test path for the from-scratch project. It is designed to run in the user's iPhone browser and uses no pretrained model, remote inference API, Python runtime, npm bundle, or third-party model download.

## What it is

A tiny character-level MLP language model with:
- random weight initialization;
- a 16-character context window;
- 12-dimensional token embeddings;
- a 48-unit hidden layer;
- manually implemented forward and backpropagation in JavaScript;
- next-character cross-entropy training;
- a Web Worker for computation;
- periodic local checkpoints in a separate IndexedDB database;
- restore and resume;
- pause request when the page becomes hidden.

It is not a Transformer, GPT-scale model, semantic chatbot, or finished Zerochi. Its purpose is to prove the complete mobile loop with the smallest possible footprint.

## Run requirements

- Serve index.html and worker.js from the same HTTPS origin.
- Open on the target iPhone in Safari or in a test web-app context.
- Do not add this page as a new Home Screen app. The experiment must not create a new PWA identity.
- The first run uses only embedded original sample dialogue pairs. Do not add personal information, private project records or user chat history.

The page directory is committed on the isolated development branch. The current GitHub Pages publishing configuration has not been changed, because switching the existing project's Pages source could replace the live Trial Zero site. A preview deployment must be arranged without altering the production entry point.

## Temporary iPhone preview

Development preview URL:

https://raw.githack.com/yakyouoranami723-cmd/trial0-device-probe/zerochi-from-scratch-foundation-v0.1/zerochi-mobile-lab/index.html

The preview is served by raw.githack, an independent third-party source-code preview service, not by GitHub Pages and not by the existing Trial Zero PWA. Its HTML confirmation screen must be acknowledged before the page opens. The page and its Worker are fetched from the same preview origin, so relative Worker loading can be tested there.

Use this only for a first Safari-on-iPhone technical smoke test:
- Do not add it to the Home Screen.
- Do not enter private or identifying information; keep the embedded synthetic corpus.
- The preview origin has a separate IndexedDB namespace from the production PWA. Its checkpoint will not appear in the existing Trial Zero installation.
- The service has no guaranteed uptime. If it fails to load, the source branch remains available and the production PWA is unchanged.

A later test inside the actual installed PWA requires exposing the mobile-lab folder under the existing production origin without changing its current app entry point, identity, or storage.

## Test procedure

1. Open index.html on the iPhone over HTTPS.
2. Confirm Worker and IndexedDB are available. WebGPU is only probed; the first model uses CPU JavaScript.
3. Select データを準備してモデルを初期化.
4. Select 学習開始（400ステップ） while keeping the page in the foreground.
5. Confirm that train loss and validation loss are displayed and checkpoints are periodically saved.
6. Wait for completion or test pause behavior by sending the page to the background.
7. Generate a continuation from the trained checkpoint.
8. Reload the page and select 保存モデルを読み込む. Verify the step count is restored.
9. Copy the log and report the actual generated text, loss values, elapsed time, whether the page was backgrounded, and whether the saved model restored.

## Important interpretation

A falling training loss does not prove natural Japanese or good conversation. This architecture only learns local character patterns from a tiny data sample. The next major step, only after this mobile gate passes, is a minimal causal Transformer whose memory, latency and storage costs are measured on the same iPhone.

## Storage and privacy

- The lab database is named zerochi-mobile-lab-v001.
- It does not open or modify trial0-zerochi-core-v090, the Trial Zero vault, identity keys, production caches or saved memories.
- IndexedDB is origin-scoped. A separate database name prevents application-level mixing, but it does not create a separate browser storage quota or eviction boundary. Keep this prototype checkpoint small.
- Persistent storage is requested only after the user presses the button.
- The page contains only original synthetic samples. The model checkpoint stores weights and character vocabulary, not prior user conversations.

## Limitations

- Current computation is CPU-only; WebGPU availability is detected but not used.
- If iOS suspends the page, no background training is promised. The app asks the worker to pause and saves checkpoints at regular intervals.
- A force-quit may interrupt the current short chunk; the last completed checkpoint should be restored on next open.
- Safari / PWA behavior must be validated on the actual device. A navigator.gpu object does not prove a given framework or model is compatible with its WebGPU implementation.


## Deterministic conversation shell

A separate page, conversation.html, loads dialogue-engine.js. It provides a small Japanese dialogue manager for greetings, acknowledgements, topic tracking, follow-up references, clarification, and temporary session notes. It uses authored response templates and explicit state; it does not load or train an LLM, answer open-domain facts, or persist personal information. It is a way to test the conversation-control layer independently while the from-scratch language model is still a tiny character predictor.

Open the mobile conversation page through the same HTTPS preview origin:
https://raw.githack.com/yakyouoranami723-cmd/trial0-device-probe/zerochi-from-scratch-foundation-v0.1/zerochi-mobile-lab/conversation.html

Try a short sequence such as:
1. おはよう
2. 今日はライブで音響を担当した
3. 転換が大変だった
4. それって何？
5. 覚えて：次の練習は金曜日
6. 何を覚えてる？

The session notes exist only in the page's JavaScript memory and disappear on reload/close. This is not connected to Trial Zero's encrypted memory.


## Conversation control and specification core v0.2

The mobile conversation page now loads two independent modules:

- \`spec-core.js\`: a model-independent specification contract for identity, behavioral principles, evidence provenance, memory scopes, search policy, bounded experiments and the 12 previously selected Overdrive module identifiers.
- \`dialogue-engine.js\`: a deterministic dialogue-state manager. It keeps a bounded recent-turn window in page memory, tracks the current focus, identifies questions about the assistant's own operational state, and reinterprets explicit user corrections before generic fallback handling.

The specification core is a policy description and local permission evaluator, not a grant of real capabilities. It does not perform web searches, write to shared Raimei data, change permissions, activate Overdrive or edit the Trial Zero vault. OD planning is proposal-only. Sensitive and third-party information is not automatically promoted to shared knowledge. Shared knowledge is append-only and requires explicit approval and a source.

The conversation engine is still a small rules-based controller, not a trained language model. It cannot understand arbitrary Japanese reliably or answer open-domain factual questions. Session notes and recent turns remain volatile and disappear when the page is closed or reloaded. No long-term memory, encrypted vault, model training or external connection is used.

### v0.2 regression scenario

Open the mobile conversation preview and try this sequence:

1. \`こんにちは\`
2. \`調子どう？\`
3. \`君の調子について教えて欲しいな\`
4. \`どう思う？\`
5. \`いやそうじゃなくて、君の調子はどうかな？って。君のことを聞いているんだよ。\`

Expected behavior: turns 2–5 stay focused on the assistant's operational state. The assistant explains that it can respond in the current session but does not have human-like physical condition or feelings. It must not relabel the phrase 調子 as a new topic, ask for unrelated decision criteria, or fall into a generic fallback.

The automated Node tests also cover topic corrections, ordinary opinion requests, evidence classification, search necessity, memory-write boundaries, protected system controls and proposal-only Overdrive planning.
