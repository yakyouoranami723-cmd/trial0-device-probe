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
- finetune.py: assistant-only supervised conversation fine-tuning; requires separately prepared, provenance-reviewed train and validation files.
- prepare_oasst1_ja.py: converts OpenAssistant Japanese message-tree rows into complete root-to-leaf chat paths; filters failed translations, retains tree IDs for leakage-safe splits, and writes an input checksum.
- prepare_chat_data.py: checks conversation records, deduplicates exact repeats, records source/license/revision/attribution/input checksum, and splits by conversation group.
- data/CORPUS-RESEARCH.md: Japanese language/dialogue corpus candidates and rights/quality caveats.
- New tests cover corpus and split integrity.
- `chat.py`: interactive single-turn inference entry point for an SFT checkpoint.
- `eval_chat.py`: held-out test-set loss and generated/reference comparison; never trains on test data.
- `generate.py`: raw next-token inference smoke test.
- `tests/test_smoke.py`: tokenizer, gradient, generation and SFT-window tests.
- `data/smoke_test.txt`: original, synthetic Japanese text used only to verify the pipeline.
- `data/CHAT-DATA-FORMAT.md`: safe conversation dataset format and review rules.
- zerochi-mobile-lab/: primary iPhone-first JavaScript training and inference experiment, including an isolated real-WGSL WebGPU compute probe.
- colab/zerochi_from_scratch_smoke_test.ipynb: optional development reference only; it is not the target runtime.

## Training phases

1. **Smoke test:** verify tokenizer, model, optimizer, checkpoint and generation.
2. **Corpus preparation:** for a local OpenAssistant Japanese JSON export, first run prepare_oasst1_ja.py to reconstruct whole chat paths. Then run prepare_chat_data.py on that reviewed JSONL source. It requires explicit rights-review/approval flags, records provenance, excludes known failed-translation rows, removes exact duplicates, and creates train/validation/test splits by conversation group.
3. **Language pretraining:** fit the tokenizer on training documents only; train next-token prediction from random weights and keep validation documents separate.
4. **Conversation SFT:** provide prepared train.jsonl and validation.jsonl separately. The script rejects missing provenance, wrong split labels, identical train/validation examples, and empty validation targets. It never substitutes train data for validation.
5. **Evaluation:** preserve test.jsonl until final evaluation. Test naturalness, relevance, turn continuity, uncertainty, and runtime—not just cross-entropy.
6. **PWA deployment:** keep testing iPhone Safari directly. A separate WGSL probe checks native WebGPU compute without depending on ONNX Runtime Web's current iOS WebGPU support status.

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


## Corpus preparation and SFT split policy

Example preparation, after manually reviewing the exact source revision and license:

For OpenAssistant Japanese, first reconstruct message-tree branches into complete conversations. The source file must be downloaded separately and is not committed to this repository:

~~~bash
python prepare_oasst1_ja.py \
  --input data/incoming/oasst1_89k_ja_20231027.json \
  --output data/incoming/oasst1_ja_conversations.jsonl
~~~

Then add source provenance and create the leakage-resistant splits:

~~~bash
python prepare_chat_data.py \
  --input data/incoming/source.jsonl \
  --out-dir data/prepared/source-revision \
  --source source-name \
  --source-url https://example.org/dataset \
  --revision exact-commit-or-release \
  --license Apache-2.0 \
  --attribution "Required upstream attribution" \
  --rights-reviewed \
  --approved-for-training
~~~

The command does not fetch or approve a source on its own. It records the operator-supplied rights decision; this is an audit gate, not legal advice. Review and sample the output before training. All examples from a shared conversation root are assigned to one split, exact duplicates are removed before splitting, and the test split must remain unused until final evaluation.

SFT consumes both prepared files explicitly:

~~~bash
python finetune.py \
  --base-checkpoint runs/pretrain/best.pt \
  --tokenizer runs/pretrain/tokenizer.json \
  --data data/prepared/source-revision/train.jsonl \
  --validation-data data/prepared/source-revision/validation.jsonl
~~~

Do not pass the test split to the training script. The current corpus register is data/CORPUS-RESEARCH.md; no external corpus has been downloaded or incorporated into model weights yet.


## iPhone WebGPU diagnostic page

The standalone page zerochi-mobile-lab/webgpu-compute-test.html is a single-file Safari diagnostic. It renders its status and UI independently of GPU availability and runs a small WGSL matrix multiply directly on the main thread. This intentionally avoids requiring a separate Worker file for the first GPU compute check. The separate webgpu-probe-worker.js is retained for a later dedicated-worker comparison.

For browser preview, use an HTML-capable static host that sends a text/html MIME type. GitHub's raw file endpoint may serve HTML as text/plain, which displays source instead of rendering the page. The repo's HTML source itself should not be opened as a raw text URL when testing Safari.


## Export a Python checkpoint for the browser WebGPU runtime

After a project-owned training run has produced a matching checkpoint and tokenizer manifest, export them together:

~~~bash
python export_webgpu.py \
  --checkpoint runs/pretrain/best.pt \
  --tokenizer runs/pretrain/tokenizer.json \
  --out runs/pretrain/zerochi.zcwb
~~~

The exporter uses a versioned \`.zcwb\` format with little-endian FP32 tensors, config/tokenizer metadata, exact tensor shapes, per-tensor and payload SHA-256 hashes, and the tied token/output embedding contract. PyTorch Linear matrices are transposed once for the browser's \`[input, output]\` kernel layout. Only project-owned checkpoints should be passed to the exporter.

The browser runtime importer is \`zerochi-mobile-lab/checkpoint-format.js\`; \`checkpoint-import-test.html\` loads a user-selected local package and runs the imported tensors through the same decoder WebGPU forward path. It does not upload the checkpoint or touch production Trial Zero storage.

CI currently validates the bridge with a deterministic random-initialized two-layer checkpoint. It checks Python export → browser tensor parse → tokenizer restore → browser CPU logits parity against Python, plus SHA-256 corruption rejection. That fixture is untrained and is only a serialization/layout test. The iPhone GPU import test and actual trained-model quality evaluation are separate gates.
