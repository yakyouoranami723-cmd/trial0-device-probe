# Zerochi From-Scratch: Design & Research Notes

Date: 2026-12-20  
Status: initial design; all deployment decisions remain subject to measured tests.

## 1. Product objective

The priority is not autonomous reasoning or a large benchmark score. It is a stable Japanese conversation loop:
- answer the latest message;
- keep the local topic and recent turns straight;
- ask a relevant follow-up when appropriate;
- avoid inventing facts or memories;
- recover gracefully when the model output is unusable;
- preserve information with its source and confidence.

The language model is only one subsystem. The conversation manager, memory store, retrieval, deterministic tools, safety checks, and UI are independently implemented components.

## 2. Definition of an independently trained model

The project will not initialize from SmolLM, Qwen, LFM, TinyLM, or another pretrained checkpoint. The model's parameters are initialized locally at random and learned from our selected data.

It is still reasonable to use a numerical framework:
- PyTorch supplies tensors, automatic differentiation, optimizers and hardware backends.
- The tokenizer, Transformer blocks, forward pass, training/evaluation loops, chat format, sampling and application logic remain project-owned.
- A framework is not a pretrained language model. Avoiding a pretrained checkpoint is the important boundary for this goal.

A later fully handwritten numerical/autograd engine is possible as an educational experiment, but it is not required to make the model's architecture and weights our own. Writing a matrix multiplication kernel before learning whether the language model works would add engineering risk without helping the first conversation milestone.

## 3. Proposed architecture

### A. Tokenizer
Start with UTF-8 byte IDs (0-255) and train byte-pair merges on our corpus. Reserve explicit IDs for PAD, BOS, EOS, SYSTEM, USER and ASSISTANT. This guarantees that any UTF-8 input can be represented without an external Japanese morphological analyzer.

Trade-offs:
- byte-level encoding is language-independent and has no out-of-vocabulary characters;
- Japanese characters initially use multiple bytes, so sequence length can be long;
- BPE merges frequent sequences and reduces that length;
- a small or unrepresentative corpus creates a poor vocabulary.

The first implementation is intentionally simple and deterministic. It is a research baseline, not a claim to outperform SentencePiece.

### B. Language model
Use a decoder-only causal Transformer:
- token embeddings;
- learned position embeddings for the first export-friendly implementation;
- pre-LayerNorm residual blocks;
- causal multi-head self-attention;
- GELU feed-forward network;
- tied token embedding/output projection;
- next-token cross-entropy objective.

The original Transformer paper introduced attention-based sequence modeling and showed greater parallelizability than recurrent alternatives. A decoder-only causal model is the simpler next-token-prediction variant used here.

Initial micro-model settings are intentionally small (2 layers, 4 heads, width 96, context 64). After the pipeline passes, we can measure alternatives such as RMSNorm, RoPE, SwiGLU, grouped-query attention and longer context. Do not add them all before a stable baseline exists.

### C. Training
Phase 1: next-token pretraining on cleared text.  
Phase 2: supervised conversation fine-tuning on reviewed message/answer pairs.  
Phase 3: optional preference tuning only after reliable preferred/dispreferred examples exist.

Do not treat RAG or memory writes as model training. User-specific facts should remain in the encrypted memory system. A future training set must be reviewed and stripped of personal data.

### D. Conversation runtime
The independent conversation manager should handle:
- recent-turn selection and explicit current-topic state;
- intent classification for predictable tasks;
- model prompt assembly using the project's exact special tokens;
- relevant memory retrieval with provenance and confidence;
- deterministic calculations and known-state lookups;
- output checks and one bounded repair attempt;
- fallback Japanese responses when generation fails.

The existing v0.9.7 prototype provides lessons and code references, but this new branch is its own implementation and does not write to the old vault.

### E. iPhone inference
Train in a development environment, then export the project-trained weights to a browser-compatible format. First deployment candidate: ONNX Runtime Web WASM, because its official compatibility table lists WASM CPU for Safari iOS. Its current table lists WebGPU as unsupported on Safari iOS; do not infer provider support merely from `navigator.gpu`.

The iPhone target is the existing PWA. Test a standalone lab page within the existing origin only after model size and memory have been measured. Do not change the origin or service worker for the first model test.

## 4. Compute and feasibility

A sub-10M-parameter model can learn useful narrow behavior with carefully constrained data, as demonstrated by the TinyStories work. That is not proof that a sub-10M Japanese model can handle unrestricted conversation. General Japanese conversation requires much broader language coverage, more diverse examples, and significantly more training.

Google Colab offers a free hosted notebook tier, but its documentation explicitly says GPU access and usage limits are dynamic and not guaranteed. Therefore:
- CPU smoke tests should be possible with tiny settings;
- use an available GPU when the service provides one;
- save checkpoints frequently;
- make every training run restartable;
- never plan the project around guaranteed free GPU hours.

The Chromebook's exact CPU/RAM/GPU have not been measured in this work. It remains the development device; the iPhone remains the inference target.

## 5. Data plan

### Stage 0
Only original, synthetic Japanese text written for this repository. Its purpose is code-path verification, not useful general-language learning.

### Stage 1
Potential sources for a reviewed corpus:
- Aozora Bunko: check individual work status. The current site lists both works without copyright and works with copyright. Translations can retain separate rights.
- Wikimedia dumps: reusable under the applicable Wikimedia licensing requirements; build attribution and share-alike tracking into the data manifest.
- Original user-authored conversation examples and documentation, only when deliberately selected and approved for training.

Do not silently download or ingest arbitrary web pages. The data pipeline should produce a manifest containing source URL, title, creator, license, access date, preprocessing operations, and inclusion decision.

A public-domain literary corpus alone is not enough for natural modern conversation. Add separately licensed conversational examples and original examples that model casual contemporary Japanese.

## 6. Evaluation

Every candidate must use the same versioned prompts and save the actual outputs for human review. Initial 20-30 test groups:
1. greeting and short turn-taking;
2. everyday Japanese question;
3. simple explanation;
4. reference to the prior turn;
5. relevant memory recall;
6. correct abstention when a memory is absent;
7. clarification of ambiguous references;
8. short multi-step request;
9. paraphrase and nuance;
10. uncertainty and factual restraint.

Score:
- Japanese naturalness (human 1-5);
- relevance / semantic correctness;
- turn-to-turn coherence;
- instruction adherence;
- hallucinated or fabricated memory rate;
- useful clarification rate;
- response length;
- time-to-first-token and total latency;
- crashes, peak memory, battery/heat, storage footprint.

Loss decreasing only proves that the model fits its training objective. It does not prove that a good conversation model has been learned. Keep train/validation splits, a held-out prompt set and the exact model/data/config versions.

## 7. Risks and gates

- **Data volume:** too little data causes memorization and brittle output. Gate: hold out examples and inspect actual generations.
- **Tokenizer quality:** a poor tokenizer wastes context. Gate: test encode/decode round trips and Japanese sequence lengths.
- **Compute:** free GPU access is variable. Gate: checkpointed, small experiments first.
- **iPhone memory:** on-disk weight size is not peak runtime memory. Gate: test one small model, one session, short context, then expand.
- **ONNX compatibility:** not every PyTorch operator/export shape works in the browser. Gate: export and run an exact smoke test before deployment.
- **Privacy:** never mix private encrypted memory into base training. Gate: data manifest review.
- **Quality:** a self-trained tiny model may not be conversational. Gate: compare against baseline and expand only when evidence supports it.

## 8. Immediate work completed / next user action

This branch contains the initial tokenizer, model, training loop, tiny original corpus and Colab smoke-test notebook. The first user-side action will be to open the notebook and run the small smoke test. It does not download a pretrained model and does not access the existing PWA or its encrypted storage.


## 9. Mobile-first correction (2026-12-20)

The actual product target is the smartphone, specifically the existing iPhone PWA. The project must not treat Chromebook/Colab as the primary implementation or test environment.

### Development rule
- Design and validate the runtime on iPhone first.
- Use the existing iPhone PWA as the eventual target; no new PWA identity, icon, origin, or installation should be introduced.
- Development tools on other devices may help edit source or inspect logs, but they do not define the architecture or count as target-device validation.
- Do not load any large model or training corpus onto the existing PWA until a measured mobile memory/storage gate passes.

### Current iPhone runtime evidence
- WebKit documents WebGPU support in Safari 26 on iOS/iPadOS. This makes GPU compute a possible direction, but does not prove that every library, model graph or training kernel is compatible or performant.
- TensorFlow.js supports browser/mobile development and browser model training. Its WebGPU backend is an optional package with its own supported-operation and device constraints. It must be tested on the actual iPhone, not assumed from desktop examples.
- IndexedDB is available for browser-local data and is used by TensorFlow.js model saving. The mobile lab uses its own tiny database name. This is application-level separation only; WebKit storage quotas and eviction policies operate at the origin level, so keep experimental writes small and report quota/persistence state.
- The current mobile micro-LM deliberately uses a Web Worker and plain JavaScript CPU arithmetic first. This removes model downloads and third-party runtime dependencies from the first iPhone test. It checkpoints frequently and asks to pause when the page becomes hidden.
- WebGPU is probed, not used by this first prototype. A later measured comparison can evaluate a WebGPU implementation or TensorFlow.js WebGPU backend.

### Mobile lab stage 0 limitations
`zerochi-mobile-lab/` contains a character-level MLP next-token model (not a Transformer and not a general chat model). It is intentionally small. The purpose is to verify that the target phone can initialize a model, train its own weights, save them, restore them and generate a continuation without a pretrained checkpoint or an external model download.

This test does not establish semantic conversation ability. If it passes, the next step is a more expressive tiny causal Transformer in a browser-compatible training engine, starting with the smallest architecture that can be measured safely on the phone.

### Mobile gates before increasing complexity
1. Verify Worker, IndexedDB, storage estimate, and WebGPU API/adapter on the target iPhone.
2. Train the tiny MLP in short foreground chunks; measure elapsed time, loss, generated text and interruption recovery.
3. Confirm saved weights survive a reload and are restored from the lab database.
4. Measure memory and battery/heat behavior before increasing parameter count or context length.
5. Only then test a small Transformer and WebGPU kernels.
6. Keep the production vault, identity and caches untouched until the experiment is separately reviewed.

### References
- WebKit Safari 26 WebGPU support: https://webkit.org/blog/17333/
- TensorFlow.js supports browser/mobile development and in-browser training: https://www.tensorflow.org/js/
- TensorFlow.js WebGPU backend details: https://github.com/tensorflow/tfjs/tree/master/tfjs-backend-webgpu
- TensorFlow.js browser IndexedDB model persistence: https://www.tensorflow.org/js/guide/save_load
- WebKit storage quota and eviction: https://webkit.org/blog/14403/updates-to-storage-policy/
- Google Colab resource limitations (fallback reference only): https://research.google.com/colaboratory/faq.html
