# Zerochi From-Scratch Lab — Current Status

Updated: 2026-12-20  
Branch: `zerochi-from-scratch-foundation-v0.1`  
Base: `main`  
Status: **mobile-first lab code committed; awaiting iPhone-side preview and smoke test**

## Implemented in this branch

- Project-owned UTF-8 byte-level BPE tokenizer; vocabulary merges are learned from the supplied corpus.
- Project-owned decoder-only causal Transformer; parameters are initialized randomly.
- Next-token pretraining loop with train/validation loss, gradient clipping, deterministic seed and periodic checkpoints.
- Assistant-only supervised fine-tuning script for reviewed JSONL chat examples.
- Command-line raw generation and chat entry points.
- Unit tests for Japanese encode/decode, model forward/backpropagation, generation shape and SFT window alignment.
- Original small Japanese smoke corpus and provenance manifest.
- Google Colab notebook to run tests, train a tiny model, inspect raw generation and download a ZIP of the output artifacts.
- Architecture, data-rights, privacy, compute and evaluation notes.

## Explicitly not completed

- The notebook and Python tests have **not yet been executed in the user's runtime**.
- No useful Japanese conversation ability has been demonstrated.
- No production model checkpoint has been trained or downloaded.
- No ONNX export or iPhone inference test has been completed.
- No code has been merged into `main`.
- The existing Trial Zero identity, v0.9.6 core, IndexedDB vault, AES-GCM key, service worker and model caches have not been modified by this branch.

## First user-side action

Open the notebook:

https://colab.research.google.com/github/yakyouoranami723-cmd/trial0-device-probe/blob/zerochi-from-scratch-foundation-v0.1/zerochi-from-scratch/colab/zerochi_from_scratch_smoke_test.ipynb

Then use **Runtime → Run all**. The notebook:
1. clones this public branch's source code;
2. runs the test suite;
3. learns a tokenizer from the repository's original sample text;
4. trains a very small Transformer from random weights;
5. runs a raw generation check;
6. downloads `zerochi-smoke-run.zip` containing checkpoint, tokenizer, loss history and config.

It does not download any pretrained model and does not access Trial Zero's PWA, encrypted memory or personal chat history. The first run is strictly a software pipeline test; nonsensical generated text is expected.

Colab may provide CPU only. The notebook selects an available CUDA GPU automatically, otherwise it falls back to CPU. Google's free Colab resources and GPU availability are variable and are not guaranteed.

## What to return

Share the ZIP or paste the full notebook output, especially:
- the Python / PyTorch / GPU status;
- unit-test results;
- train and validation loss at each evaluation step;
- generation output;
- any traceback if a cell fails.

After that, the next task is to review the measured iPhone pipeline result, then expand from the micro-MLP to a minimal causal Transformer that is still practical on the target device. Curate an appropriately licensed Japanese corpus only after the runtime and memory gate passes. Do not add private memories or personal chat logs to the training corpus.

## Current decision

The project will not start from pretrained model weights. PyTorch is used only as the numerical/autograd engine for the first implementation; the tokenizer, model architecture, model weights, training objective, training loop and conversation format are project-owned. A future handwritten matrix/autograd engine is optional research, not a prerequisite for an independently trained model.
