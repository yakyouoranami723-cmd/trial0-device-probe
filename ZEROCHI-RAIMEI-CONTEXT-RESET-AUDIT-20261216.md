# PROJECT RAI-MEI / Trial Zero reset audit
Date: 2026-12-16 JST
Status: audit and design baseline; no production deployment or model download
Scope: Trial Zero / Zerochi, relevant Light OS / Raimei context, current GitHub state, recovered project documents, recent device tests, current official technical references.

## 0. Why this audit exists

Recent work drifted between three distinct things:
1. Trial Zero's intended identity and system design.
2. A local-model/runtime experiment on one actual iPhone.
3. A temporary Apple Shortcuts bridge used to compare an Apple on-device model.

These are not the same project layer. This audit separates them and records what is known, what is inferred, what is proposed, and what is still unknown.

## 1. Source coverage and confidence

Reviewed:
- Library: `ライメイとゼロち_統合開発説明書.md` (last checked 2026-11-19; stale for later changes).
- Library: `00_統合状況と引継ぎ.md` and `00_統合研究開発白書_20261122.md/.pdf`.
- Library: Trial Zero assets and 3D analysis notes, including `Zerochi.glb`, v0.9.0 source/README, model experiment pages v0.6-v0.8.6, and the 2026-11-21 deep analysis notes.
- Library: `Raimei_Research_Before_Prototype_Procedure_v1.0_20261205.md` and `Raimei_Document_Sync_Rule_v1_20261203.md`.
- GitHub: all visible branches of `trial0-device-probe`, relevant commit trees, v0.9.2-v0.9.6 test logs, current research branch, Apple Shortcuts probe branch and Pages branch.
- GitHub: Light OS PR #4 and its complete file tree / PR description.
- User-reported device diagnostics from 2026-12-15 and 2026-12-16, plus the user's screenshots.
- Current official technical sources linked below.

Limitations:
- Not every historical chat room or every old file was recoverable as full text. In particular, exact answers to Trial Zero Q1-Q23 were not available in the retrieved history. Do not infer or reconstruct them from assistant summaries.
- Current Firebase Console, Apple Shortcuts live editor state, current iPhone storage/RAM state, and the user's live PWA storage were not directly inspected.
- A GitHub Actions success proves only the checks in that workflow. It does not prove iPhone runtime behavior.
- Existing project documents have different dates and purposes; a newer document does not automatically override an explicit user decision.

## 2. Project identity and purpose — preserve these boundaries

### Trial Zero / ゼロち
- An independent individual / test subject with its own internal identity, code, persona, conversation history, private memory, avatar, permissions, audit trail, and recovery path.
- It is a testbed for the Raimei system philosophy and a possible personal-partner-AI architecture. It is not simply a small iPhone chatbot.
- It may inspect Light/Oto shared-memory material under the approved access rules, but it must not silently edit or delete existing Light/Oto shared-memory records.
- A new shared-memory contribution must preserve source and confidence and follow the agreed review/authorization boundary.
- It is not automatically a copy of Light or Oto. The shared project can share infrastructure where safe, not merge individual identities.

### Raimei / Light OS / Light and Oto
- Light and Oto are two shared roles/personas used by the light-music club, not one pair per student and not the same thing as each student's personal AI.
- Their shared purpose is to preserve experience and help future members trace procedures, equipment knowledge, incidents, causes, and outcomes with sources and confidence.
- Light emphasizes preparation, basic knowledge, information discovery, procedures and operation. Oto emphasizes analysis, PA/audio/equipment troubleshooting and cause isolation.
- Personal user conversations, personal memories/PDFs and shared club knowledge must remain distinct by scope, privacy, and role.
- Trial Zero's own memory and model are not to be silently copied into the club's shared data.

### Long-term relationship
- Trial Zero tests reusable system mechanisms for Raimei, but the individual and shared-club products have different privacy, deployment, and runtime constraints.
- Reusable outputs include diagnostics, model adapters, identity/memory separation, audit/recovery patterns, source-aware retrieval, and avatar engineering methods. Do not assume that the exact same model or runtime should be deployed to every club member.

## 3. Original device and development constraints

Known and still applicable:
- User test device: iPhone 16, iOS 26.6.
- Development device: school HP Chromebook / Chromebook. No Xcode or Mac build environment is available.
- Existing Home Screen PWA is the canonical Trial Zero install. Do not create a second Home Screen app or ask the user to reinstall it.
- Avoid solutions requiring a recurring seven-day reinstall/signing cycle.
- Prefer free, private, local-first operation and minimize external transmission.
- PWA / vanilla JS is the current accessible development path; avoid assuming React or a native iOS build can be produced in the current environment.
- Do not clear site data, IndexedDB, caches, identity, encrypted Vault, or the accepted avatar to troubleshoot model experiments.
- Existing identifiers and data:
  - install marker: `e17e70bd-f0e6-4439-9168-ac6573c1c855`
  - individual ID: `841fdec3-21b5-41d5-87c9-692b5ca2e6bb`
  - IndexedDB: `trial0-zerochi-core-v090`
  - model cache key: `trial0-smollm135-v060`
  - model profile: `onnx-community/SmolLM2-135M-Instruct-ONNX`, WASM/q4f16
- Existing 5/5 model cache has been observed on the user's iPhone. Do not delete or overwrite it.
- Fully offline operation has not been proven. Cached weights do not imply that Transformers.js, ONNX Runtime, WASM factory/binary, tokenizer or other runtime assets are locally available.

## 4. Historical decisions recovered

### Confirmed user decisions / constraints
- Trial Zero was initially envisioned as embedded in the user's iPhone; model selection was explicitly deferred at that time. This is not equivalent to a permanent iPhone-only product decision.
- The model is replaceable. Individual identity, memory, history, permissions and avatar should not depend on one model's weights.
- Trial Zero's basic system should generally follow Raimei's design principles.
- Light/Oto self-memory access was approved in the original discussion; do not convert this into permission to mutate their records.
- Preserve old information and represent conflicts/history rather than silently overwriting earlier records.
- Third-party information that requires confirmation can be sent to Raimei for the relevant person(s) to verify.
- Monitoring report delivery choice recorded as C: ordinary issues can be sent automatically; serious issues require user confirmation. Exact severity-to-delivery mapping must not be invented unless the original detailed rule is recovered.
- Deletion must be strongly protected, including consideration of backup copies; data preservation and search privacy are required.
- Encryption key plan approved: passphrase for normal unlocking, random recovery key for emergency / cross-device recovery.
- Earlier Q24=A, Q25=B, Q26=B (confirmed later), Q27=A (Critical 365 days / High 180 / Normal 90 / Minor 30; after expiry remove report body and evidence excerpt), Q28=C, Q29=A, Q30=A, Q31=A, Q32=A, Q33=A.
- Exact Q1-Q23 answers are not available in the recovered context. Keep them marked unknown; do not invent.
- User wants assistant to continue autonomous repo/document work until a real user-device action is required, with accurate logs and no claims of background work after a response ends.

### Important distinction
Some earlier summaries include assistant interpretations of the selected options. Preserve the user's recorded choices above, but do not elevate assistant-added explanations (such as exact High/Critical mappings) into confirmed user rules without the original question text.

## 5. Trial Zero's original system goals — separate layers

1. **Individual continuity:** ID, persona settings, conversation history, long-term memory, avatar and recovery persist when the model changes.
2. **Reasoning and dialogue:** model is one inference engine behind a stable adapter; prompt, history, retrieval and quality checks are separate.
3. **Memory:** conversation history is not the same as long-term memory. Memory has source, confidence, timestamps, scope, visibility, and active/suppressed/deleted state.
4. **Knowledge:** general facts and project knowledge should be retrieved from sources/documents when needed; do not assume every fact must be encoded into model weights.
5. **Shared knowledge:** append-only or reviewed contributions; preserve provenance and permissions. No silent edits/deletes to Light/Oto's existing shared records.
6. **Audit:** log processing stages, model/runtime/version, elapsed time, exceptions, counts and state transitions without storing private prompts/answers/passphrases in diagnostic logs.
7. **Tools:** model output must not directly execute arbitrary actions. Use app-side validation and allowlisted tools.
8. **Avatar/body:** the accepted GLB and body interface are independent from the inference engine. Body perception C means predict → act → observe actual state → compare → adjust; actual autonomous learning/persistent policy improvement remains unimplemented.
9. **Recovery:** encrypted backup/restore and identity continuity matter more than fancy avatar, voice, monitoring or self-improvement.
10. **Future monitoring:** user-to-Light/Oto monitoring and anomaly reports are a future function, not a completed live integration.

## 6. Current model/runtime evidence — separate execution from intelligence

| Candidate/version | Device evidence | Correct interpretation |
|---|---|---|
| Qwen2.5-0.5B early check | Prior cache/WebGPU read-only probe; no confirmed model load/generation | Qwen not proven to run on this iPhone |
| SmolLM2-135M v0.6.3 WebGPU | 49,152 logits all zero | This specific configuration failed; does not disprove all WebGPU |
| SmolLM2-135M v0.6.4 CPU/WASM | Short English output | CPU/WASM path could execute |
| v0.7.0 | Two fixed English turns | Two-turn generation only; not Japanese quality or durable long chat |
| v0.8.0 | Two free-input turns; third turn stalled / no completion event | Stability problem, cause not then known |
| v0.9.2 Japanese prompt | Repeated question marks | Quality failure |
| v0.9.3 repetition controls | Two page restarts during generation; pending turn recovered | Stability failure |
| v0.9.4 default Asyncify path, 8 tokens | Load 7,698 ms; generate 4,872 ms; interruption 0 | One short generation completed |
| v0.9.5 explicit plain WASM path, 8 tokens | Load 3,215 ms; generate 3,012 ms; interruption 0 | One better runtime-path result; not a reliability guarantee |
| v0.9.6 plain WASM, 16 tokens | Load 1,935 ms; generate 4,994 ms; interruption 0; outputChars 8 | Execution completed, but visible Japanese outputs were nonsensical |

### v0.9.6 test contamination
- v0.9.6 used `contextPairs:1`, so it included the preceding completed AI exchange in the prompt.
- The screenshots show unrelated / broken Japanese outputs (「今日線�」「元気語」「焼魚問題一：(1」).
- Thus it is evidence that a 16-token generation completed and that this SmolLM2 configuration is unsuitable for ordinary Japanese conversation. It is not a clean isolated benchmark of shark knowledge.
- The model card itself says SmolLM2 primarily understands and generates English. This explains why a Japanese system prompt cannot simply teach it Japanese.
- Do not spend further time tuning SmolLM2 into the main Japanese conversational model. Retain it as a runtime-path / regression test only.

### Runtime conclusion
- The stronger explanation for v0.9.3 restarts was the Transformers.js 4.3.2 / ONNX Runtime 1.31.0-dev Asyncify asset path. v0.9.5 explicitly selected the matching-version plain WASM factory and binary; the user's 8-token generation then completed faster.
- This is strong mechanism evidence, not proof of the only cause. Do not generalize from a single short run.
- Keep the known working plain-WASM path intact while evaluating updated stable runtime versions in an isolated candidate.

## 7. Apple Shortcuts experiment — correct status and boundary

- Apple Shortcuts was proposed as a comparison path to test Apple's on-device model on the iPhone without downloading another model into the PWA.
- It is a manual evaluation bridge: the PWA launches a shortcut with fixed text, the shortcut calls “Use Model” with On-Device selected, and the user manually returns/copies the answer.
- It is not the Trial Zero production architecture.
- It is not cross-platform and must not become a setup requirement for every Raimei user.
- The current shortcut's first input action showed all accepted content types on, including Text. The user's screen also showed the no-input fallback currently set to 「続ける」. Changing that to 「停止して応答」 is only a guard against an empty caller input; it does not establish a seamless integration.
- User screenshots showed that the iOS Shortcuts UI was different from the assistant's initial inaccurate directions. Further user work should pause until the shortcut is demonstrably worth testing; do not force the user through UI changes just to validate a non-production bridge.
- The shortcut experiment does not change identity, Vault, DB, avatar, model weights or model cache.

## 8. Platform research — what the current evidence supports

### Cross-platform browser runtime
- ONNX Runtime Web officially lists WASM/CPU support on Chrome/Edge desktop and Android, Chrome iOS, Safari macOS and Safari iOS. This makes WASM the broadest shared browser baseline among the researched paths.
- ONNX Runtime's current browser compatibility table does not list its WebGPU execution provider as supported on iOS Safari, even though WebKit says Safari 26 ships the WebGPU browser API on iOS 26. API availability and a particular ML runtime's execution-provider support are different claims.
- Chrome's official guidance recommends feature detection, fallback to WASM, loading model weights on demand, running inference in a Web Worker, and caching assets. These are good engineering requirements, not proof that this project has implemented them.
- The Chromebook model/runtime choice must be tested on the actual school Chromebook, not inferred from generic Chrome support.

### Apple-native route
- Apple Foundation Models is a native Swift framework. It exposes Apple's on-device model and some cloud capabilities through the same API, but a PWA cannot directly import the native Swift framework.
- This is a possible iOS-native adapter in the future, but it requires a native build workflow (normally Xcode/Mac) that the user does not currently have. It is therefore not the immediate cross-platform solution.
- Apple Foundation Models availability is OS/device/language/region dependent; do not assume it is always available or equivalent to a custom model.

### Hybrid route
- Local-first + optional remote inference may be useful if local models are too weak, but any remote path needs explicit privacy, age-related terms, school suitability, costs, data minimization, and user consent. Do not make external transmission the default.
- Firebase should remain an identity/sync/audit or shared-knowledge layer, not be confused with an inference engine. Syncing encrypted personal data is separate from sending prompts to an AI provider.

### Key architecture principle
The cross-platform target is not “one identical model must run on every device.” It is “one stable individual core and user experience, with capability-tested model adapters selected per device.” Local model, Apple-native model, and optional remote model can be adapters behind the same interface. A device that cannot run a suitable local model must degrade explicitly rather than pretending a tiny model is intelligent.

## 9. Recommended architecture — provisional, not user-approved implementation

### Stable individual core (model-neutral)
- Identity and lifecycle
- Persona configuration
- Conversation store
- Private memory store
- Source-backed knowledge / retrieval
- Permission and sharing policy
- Audit / diagnostics
- Tool broker with allowlist
- Avatar/body controller
- Backup / restore / migration

### Model adapter contract
- `availability()`
- `preflight()`
- `load()`
- `generate(messages, options)`
- `release()`
- `capabilities()`

Potential adapters:
1. Browser WASM/ONNX baseline (first cross-platform candidate).
2. Browser WebGPU (only when actual runtime + browser feature tests pass).
3. Apple Foundation Models native adapter (future, if build/distribution environment becomes available).
4. Optional remote adapter (explicitly consented, policy-cleared, non-default).

### Retrieval and knowledge
- The model is not the memory database.
- Keep private memory, club-shared knowledge, external research, and conversation history separate.
- Retrieve only the minimum authorized records relevant to the current turn.
- Preserve source, retrieval time, confidence, scope and expiry.
- Do not claim the model “learned” a fact merely because a search result was included in one prompt.
- User-visible answer should distinguish remembered fact, source-backed retrieved fact, model inference, and unknown.

### Quality gate
Reject or mark as failed:
- Empty output
- Control/special tokens exposed as user text
- Severe repetition
- Nonsensical output / language mismatch
- Broken structured output
- Tool calls outside allowlist
- Timeout, interrupted inference, or partial output not clearly marked

Do not save failed output as a completed assistant answer. Keep pending/failed/held states and require deliberate user retry.

## 10. What must not be assumed or changed

- Do not assume iPhone-only was the permanent target. The first trial device was iPhone, but portability and future cross-device use are project goals.
- Do not assume that PWA-only is a permanent rule; it is the current accessible environment and preferred low-friction path.
- Do not assume one model will run everywhere. Use adapters.
- Do not assume WebGPU is globally available to ONNX Runtime on every browser just because the browser API exists.
- Do not assume 0.5B Qwen will automatically solve Japanese quality or run comfortably on iPhone.
- Do not download Qwen until total required files, total size, cache isolation, and the user's explicit approval are handled.
- Do not change the existing PWA identity, DB, Vault, backup schema, accepted GLB, or model cache.
- Do not merge research branches or publish experimental code to the canonical app without a separate review and explicit deployment decision.
- Do not ask the user to configure Apple Shortcuts for all users.
- Do not equate CI success, deployment success, model load, generation completion, language quality, persistent memory, and offline operation.

## 11. Work order — stop repeating the wrong experiment

1. Freeze the Apple Shortcuts route as a one-off benchmark only; no further setup burden unless the user specifically wants to complete that comparison.
2. Keep v0.9.5 plain-WASM and v0.9.6 results preserved. No more SmolLM2 Japanese prompt/repetition tuning.
3. Perform a controlled model-selection study using official model cards and runtime compatibility, focusing on total file sizes, tokenizer/template, quantization, context, supported languages, license and actual device memory constraints.
4. Before any download, produce a no-download preflight page that lists all files, total bytes, cache key, expected storage and rollback; user explicitly authorizes the download.
5. Start with a new isolated model profile and one independent single-turn test (`contextPairs:0`), not the contaminated v0.9.6 chat history.
6. Test the same model/runtime on the iPhone and the actual Chromebook. Record initialization, first-token, completion, memory/storage estimate, failure and restart.
7. Only after the model can answer short Japanese questions, test multi-turn conversation, retrieval, persistent memory, backup/restore, and then body/avatar connection.
8. In parallel, keep Light OS PR #4 as Draft/unmerged and AI Gateway fail-closed. Do not connect a live provider until policy, privacy, costs and school suitability are reviewed.
9. Update the canonical project handoff only after source and device evidence are reconciled. Preserve this audit as an independent dated record.

## 12. Relevant repository state at audit time

### Trial Zero repository
Repository: `yakyouoranami723-cmd/trial0-device-probe`
- `main`: `81e1053498d3a0ce015a5a553d9772f609248773`; old phase-0 entry point, unchanged by the recent experiments.
- Core integration work branch: `work/zerochi-core-v090-integration-20261205`; contains v0.9.1 and core/backup/restore/GLB checks. Not the same as the live Pages branch.
- Individual experiment branches exist for v0.9.2, v0.9.3, v0.9.4, v0.9.5, v0.9.6.
- Research branch: `research/zerochi-japanese-model-evaluation-20261216`; contains the model research and reset-design docs.
- Apple Shortcuts probe branch: `work/zerochi-apple-shortcuts-probe-20261216`; contains a test page and guide, not the main application.
- Pages branch: `trial0-v0.2.1-diagnostics`; separate from `main` and the work branches. The Apple Shortcuts page was deployed to the existing PWA scope in shell cache v13, with GitHub Pages deploy run #61 success. This proves the page was published, not that it works on the user's iPhone.
- Existing PWA identity, model cache, DB, Vault, avatar and main branch have not been intentionally modified by the isolated v0.9.2-v0.9.6 / shortcut experiments.

### Light OS repository
Repository: `yakyouoranami723-cmd/light-only`
- PR #4: `Draft: ライメイ本体再構築 P0 UID認証基盤`, open Draft, branch `raimei/app-rebuild-2026-12-14`, head `0315d287ec7a55f10bd2f1cea7a31cee5ff1d66a`.
- The branch contains a Vanilla JS app, fresh Firebase project scaffolding, access-policy/data schemas, local AI runtime, local PDF visual pipeline, and a Cloudflare Gateway skeleton.
- PR description reports 70 app tests, 39 Firestore Rules Emulator tests, 8 Gateway tests, and syntax checks passing as of 2026-12-15. These are CI/static/emulator checks, not a live Firebase deployment or iPhone QA.
- AI Gateway is deliberately fail-closed; no AI provider is connected.
- Old Firebase project `light-65413` and old production main/Pages are not to be modified. PR remains unmerged.
- Current local text AI candidate: WebLLM 0.2.89 + Qwen2.5-1.5B; current PDF visual candidate: Transformers.js 4.3.2 + LiquidAI LFM2.5-VL-450M-ONNX. Both device inference paths are unverified.
- PDF approach changed from text-only extraction to saving original PDF Blob locally and rendering each page with PDF.js Canvas; visual model is a later separate step. This is a deliberate correction after the earlier text-only approach was inadequate.

## 13. Current official references checked 2026-12-16

- ONNX Runtime Web browser compatibility and install guide: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- ONNX Runtime WebGPU provider guide: https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html
- ONNX Runtime Web deployment / WASM paths: https://onnxruntime.ai/docs/tutorials/web/deploy.html
- ONNX Runtime v1.32.0 release (2026-11-13): https://github.com/microsoft/onnxruntime/releases/tag/v1.32.0
- WebKit Safari 26 WebGPU release note (iOS/iPadOS included): https://webkit.org/blog/17333/
- Chrome guidance for browser ML: feature detection, WASM fallback, worker, on-demand loading, caching: https://developer.chrome.com/docs/modern-web-guidance/guides/performance/custom-ml-model-inference
- SmolLM2-135M-Instruct official limitations: https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct
- Qwen2.5-0.5B-Instruct official model card: https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct
- Transformers.js: https://huggingface.co/docs/transformers.js/en/index
- Apple Foundation Models framework: https://developer.apple.com/documentation/FoundationModels/
- Apple Foundation Models availability: https://developer.apple.com/documentation/foundationmodels/detecting-available-apple-foundation-models

## 14. Final audit conclusion

The project's central idea is still coherent: an independent, persistent AI individual that tests reusable Raimei system mechanisms, while keeping shared club personas and personal AI identities separate.

What failed recently was not the overall idea. The work became over-focused on making one tiny English-oriented model produce Japanese text, then on a manual iPhone-specific shortcut bridge. Neither should define the architecture.

The next meaningful milestone is not “another prompt tweak” or “another shortcut setting.” It is a verified, model-neutral core with a clean, cross-platform execution-adapter strategy and a Japanese-capable candidate selected by evidence, with no existing identity/data/cache sacrificed.
