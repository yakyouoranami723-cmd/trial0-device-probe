# iPhone Mobile Lab Result — 2026-12-20

Status: **mobile training / checkpoint / restore smoke test passed; conversational quality not achieved.**  
Source: user-supplied diagnostic log from the iPhone Safari session.

## Environment observed

- User agent reports iPhone / iOS 18_7 compatibility token / Safari 26.6.
- WebGPU API exposed.
- WebGPU adapter successfully returned.
- The prototype deliberately continued on the JavaScript CPU Worker; no GPU compute was executed.
- Web Worker and IndexedDB operated successfully.
- The production Trial Zero vault was not connected.

## Training run

- 16 sample lines.
- Vocabulary: 172 characters including special tokens.
- Train examples: 650.
- Validation examples: 151.
- Parameter count: 19,756.
- Architecture: character-level MLP, fixed 16-character context, 12-dimensional character embeddings, one 48-unit tanh hidden layer, next-character softmax.
- Initialization: random.
- Pretrained model: none.

Two separate 400-step sessions were run, for 800 total update steps.

| Point | Train loss | Validation loss |
|---|---:|---:|
| Step 25 | 5.1410 | 5.1358 |
| Step 400 | 5.0335 | 5.0278 |
| Step 800 | 4.5613 (last 25-step interval) | 4.8040 |

The initial cross-entropy is close to the uniform-prediction baseline ln(172) ≈ 5.147. Validation loss improved to 4.804, which corresponds to perplexity exp(4.804) ≈ 122. This confirms that the optimizer is learning some character-level regularities, but the next-character prediction remains highly uncertain. This metric is not a conversational quality score.

## Inference and persistence observations

- Multiple generations completed in approximately 0–7 ms each.
- Output lengths ranged from 0 to 100 characters; several outputs hit the 100-character cap and one output was empty.
- User reports the Japanese output remained incoherent.
- After reload, the model restored successfully at step 800.
- `navigator.storage.persist()` returned false on three user-initiated requests. This means persistent-storage protection was not granted; it does not mean IndexedDB is unavailable. The successful restore proves that the current origin's IndexedDB record survived this reload. It remains best-effort storage and may be evicted under storage pressure.

## What has passed

1. iPhone can run the pure JavaScript Worker and perform CPU training for this tiny model.
2. The model's own weights change during training and loss decreases on the held-out line split.
3. Generation runs locally without a remote inference/model download.
4. The separate lab IndexedDB can save and restore the checkpoint after reload.
5. A WebGPU adapter exists in this exact test browsing context, providing a credible reason to investigate a GPU compute prototype next.

## What has not passed

- Natural Japanese language generation.
- Meaningful multi-turn dialogue.
- Semantic understanding or reliable instruction following.
- Long-range context handling.
- Persistent-storage protection.
- WebGPU model training or inference.

## Why the output is incoherent

This model is intentionally not a Transformer. It is a very small MLP that sees only the last 16 characters and predicts one next character. It has no attention mechanism, no layered contextual representations, no meaningful chat-turn objective, and only 16 short synthetic sample lines. A character predictor trained on this corpus cannot be expected to generalize to open-ended Japanese dialogue.

Increasing the number of steps alone is not a rational fix: with this dataset and architecture, it is likely to memorize local patterns without gaining broad language competence. The model's current loss and speed prove the pipeline, not a useful brain.

## Next engineering priorities

1. **Keep this run as the mobile runtime baseline.** Do not overwrite its checkpoint or change production Trial Zero storage.
2. **Build a separate deterministic dialogue manager.** Handle greetings, acknowledgements, follow-up references, clarification, and known project-state responses with explicit state and authored Japanese templates. This creates a small but coherent conversation loop while the model is still weak.
3. **Replace the micro-MLP with a minimal causal Transformer.** Use the observed WebGPU adapter to prototype matrix operations and training kernels; keep a CPU fallback. Do not assume WebGPU success until a real shader computation and numerical comparison pass.
4. **Design actual conversational training data.** The current 16-line corpus is only a smoke-test fixture. Use curated, rights-cleared Japanese dialogue examples, with explicit train/validation/test splits and provenance.
5. **Evaluate generated answers, not only loss.** Save the actual output strings in an opt-in local test report, evaluate naturalness/relevance/turn continuity, and test that held-out conversations were not memorized.
6. **Re-measure iPhone constraints.** Record training time, inference time, storage, memory pressure, heat and background interruption before increasing model size.

## Important architecture clarification

For the intended product, smartphone execution is the primary requirement. The development pipeline must not require Colab or a Chromebook. Other devices can be used as optional source editors or references, but they do not count as target-device validation.

The current preview is a separate origin from the production Trial Zero PWA. Its IndexedDB checkpoint is not part of the existing app. Do not merge the lab into main or change the production Pages source merely to continue this experiment.


## Follow-up code correction after the run

The log included one zero-character generation. The generation sampler was inspected and found to allow PAD and UNK control IDs to be sampled as if they were output characters. The sampler was corrected to mask PAD and UNK before greedy or stochastic selection. This can prevent those control IDs from causing immediate empty output; it does not improve Japanese language competence. The BOS token still acts as the end-of-example marker.
