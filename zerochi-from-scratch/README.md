# Zerochi From-Scratch Lab

**Status:** foundation / smoke-test stage  
**Branch:** `zerochi-from-scratch-foundation-v0.1`  
**Target runtime and primary test device:** the user's existing iPhone PWA/browser. No Chromebook or Colab is required for the primary mobile path.

## Mission

Build a Japanese conversational system whose language-model weights are initialized and trained by this project, rather than starting from another model's pretrained weights.

This lab is deliberately separate from the existing Trial Zero application. It must not modify the production PWA identity, v0.9.6 core, IndexedDB vault, AES-GCM key, existing model caches, service worker, or main branch.

## What "from scratch" means here

- The tokenizer vocabulary and merge rules are learned from the selected project corpus.
- The decoder-only Transformer architecture is implemented in this repository.
- All model weights start from random initialization.
- The training loop, checkpoints, evaluation, sampling, and conversation formatting are project code.
- PyTorch is initially used as a tensor/autograd/optimizer engine. It supplies numerical operations, not pretrained model weights or a ready-made language model.
- Later, the trained model can be exported to ONNX for PWA inference. ONNX Runtime would be an execution engine, not the source of the model's learned knowledge.

## First milestone

The first run is a **pipeline smoke test**, not a claim that the resulting tiny model can hold natural conversation. It verifies that:
1. Japanese UTF-8 text can be encoded and decoded losslessly.
2. BPE merges can be learned from the small sample corpus.
3. A Transformer with random initial weights can perform next-token training.
4. Loss changes, checkpoints are saved, and generation runs without loading any pretrained weights.

Only after this pipeline works do we expand and curate the corpus and train a conversation-focused model.

## Current starter configuration

The notebook intentionally uses a very small model and corpus to keep the first run modest:
- byte-level BPE, vocabulary cap 384;
- 2 Transformer blocks;
- 4 attention heads;
- embedding width 96;
- context length 64;
- 100 training steps for the first smoke test.

These are debugging settings, **not** a final architecture recommendation.

## Project layout

- `tokenizer.py`: project-owned byte-level BPE tokenizer.
- `model.py`: project-owned decoder-only causal Transformer.
- `train.py`: next-token pretraining loop from random initialization.
- `finetune.py`: assistant-only supervised conversation fine-tuning for reviewed JSONL examples.
- `chat.py`: chat prompt/inference entry point for an SFT checkpoint.
- `generate.py`: raw next-token inference smoke test.
- `tests/test_smoke.py`: tokenizer, gradient, generation and SFT-window tests.
- `data/smoke_test.txt`: original, synthetic Japanese text used only to verify the pipeline.
- `data/CHAT-DATA-FORMAT.md`: safe conversation dataset format and review rules.
- `zerochi-mobile-lab/`: primary iPhone-first JavaScript training and inference experiment.\n- `colab/zerochi_from_scratch_smoke_test.ipynb`: optional development reference only; do not use it as the primary test.

## Training phases

1. **Smoke test:** verify tokenizer, model, optimizer, checkpoint and generation.
2. **Corpus preparation:** add only rights-cleared, provenance-tracked Japanese text.
3. **Language pretraining:** train next-token prediction from random weights.
4. **Conversation SFT:** train on reviewed user/assistant examples with assistant-only loss.
5. **Evaluation:** test naturalness, relevance, turn continuity, uncertainty, and runtime.
6. **PWA deployment:** export a small candidate and test iPhone Safari/WASM in a separate page before integration.

## Data and privacy rules

- Do not use the user's private chat history, personal information, or encrypted vault as public pretraining data.
- Keep factual/personal memories outside model weights in the existing encrypted memory system.
- Maintain a source, license, retrieval date, and preprocessing record for every corpus component.
- Do not ingest a whole repository or website just because it is downloadable.
- Aozora Bunko contains both works without copyright and works whose copyright remains. Check each work and translation separately.
- Wikimedia dumps are reusable under the applicable Wikimedia content licenses; preserve attribution and license obligations.
- Start with original sample text until the training pipeline is tested.

## Constraints

- iPhone is the target device; Chromebook is development-only.
- No React requirement. The runtime interface can remain vanilla JavaScript.
- Do not require paid services. Free hosted GPU availability is variable and cannot be assumed.
- No new PWA identity or storage origin is introduced by this lab.
- Do not merge this branch into `main` until a separate review and explicit decision.

## Research references

- Transformer: https://arxiv.org/abs/1706.03762
- TinyStories: https://arxiv.org/abs/2305.07759
- TensorFlow.js browser training concepts: https://www.tensorflow.org/js/tutorials
- Google Colab usage/resource caveats: https://research.google.com/colaboratory/faq.html
- ONNX Runtime Web browser support matrix: https://onnxruntime.ai/docs/get-started/with-javascript/web.html
- nanochat training pipeline reference (study reference, not a dependency): https://github.com/karpathy/nanochat
- SentencePiece tokenizer design reference (study reference; this lab has its own byte-BPE implementation): https://github.com/google/sentencepiece
