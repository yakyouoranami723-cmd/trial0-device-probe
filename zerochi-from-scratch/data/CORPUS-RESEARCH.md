# Japanese corpus research for Zerochi

Research snapshot: 2026-12-20. This is a source-selection register, not approval
to ingest every listed dataset. Re-check the exact dataset revision, upstream
terms, derived-data rights and attribution requirements before each use.

## Candidate sources

| Source | Best fit | Published information | Decision / caveat |
|---|---|---|---|
| [OpenAssistant Japanese translation](https://huggingface.co/datasets/kunishou/oasst1-89k-ja) | Multi-turn assistant conversations | Hugging Face dataset card lists Apache-2.0, about 88.8k rows, and says it is machine-translated from OpenAssistant/oasst1. It contains ng_translation quality flags. | Strong first SFT candidate after inspecting structure, excluding failed/awkward translations, and checking upstream attribution plus exact revision. It is not a native Japanese casual-chat corpus. |
| [OpenAssistant chat-formatted Japanese](https://huggingface.co/datasets/kunishou/oasst1-chat-44k-ja) | Role-formatted multi-turn SFT | Dataset card says it is a chat-format conversion of oasst1-89k-ja and retains Apache-2.0 metadata. | Convenient format, but reconstruct/inspect conversation boundaries and translation quality. Avoid duplicate use with the 89k source. |
| [Multi-Relational Multi-Party Chat Corpus](https://huggingface.co/datasets/nu-dialogue/multi-relational-multi-party-chat-corpus) | Natural Japanese small talk and speaker relationships | Hugging Face card says CC-BY-SA-4.0, while the repository's dataset loading script declares CC BY-ND 4.0. | **HOLD — do not train on it yet.** Conflicting license declarations must be reconciled with the maintainers. The card also cautions against identifying or impersonating speakers; do not use persona/personality/demographic fields. |
| [Japanese Dolly 15k](https://huggingface.co/datasets/llm-jp/databricks-dolly-15k-ja) | Single-turn instruction response | CC-BY-SA-3.0; Japanese translation of Dolly 15k. | Secondary SFT source, not a multi-turn conversation substitute. Preserve CC-BY-SA obligations and inspect translation artifacts. |
| [Japanese Wikipedia snapshot](https://huggingface.co/datasets/izumi-lab/wikipedia-ja-20230720) | General Japanese factual/prose pretraining | Dataset card lists CC-BY-SA-3.0 and about 1.36M rows. | Useful content breadth, but attribution/share-alike obligations and encyclopedic register must be managed. Not dialogue data. |
| [Aozora public-domain subset corpus](https://b2find.eudat.eu/dataset/ebd7083e-fe52-5f55-b585-983973857a02) | Long-form Japanese prose pretraining | The catalog describes a subset excluding works not freely available in the public domain; corpus metadata lists CC-BY-4.0. | Useful for historical/literary Japanese, but not a substitute for contemporary conversational Japanese. Verify the exact downloadable package and work-level status. |
| [BCCWJ](https://clrd.ninjal.ac.jp/bccwj/en/) | Contemporary balanced written Japanese | 104.3 million words across genres. Free online interfaces and paid offline editions are described; commercial use is handled individually. | Do not treat it as an unrestricted bulk-download/training corpus. Investigate the applicable license/contract before use. |
| [CC-100 Japanese](https://huggingface.co/datasets/range3/cc100-ja) | Very large web-text pretraining | Japanese extraction lists about 458M rows / 47.9 GB. | Defer. The crawl's source-level rights/quality are heterogeneous; size alone is not a reason to ingest it. |

## Recommended sequence

1. Begin with original project-authored Japanese examples to exercise the pipeline.
2. Start with OpenAssistant Japanese as an Apache-2.0-declared SFT candidate after rights and quality review. The multi-party chat corpus may better match casual exchange, but it remains on HOLD because of the conflicting license declarations.
3. Keep general-language pretraining text separate from chat SFT. Wikipedia and Aozora are not conversation corpora.
4. Add larger corpora only after measuring data quality, model capacity, training time and mobile inference cost.
5. Keep a held-out test set that is never used for tokenizer fitting, pretraining, SFT, prompt construction or manual answer tuning.

## Rights and quality gates

For every imported source, record: source URL, exact revision/date, dataset license, upstream license, attribution text, transformations, exclusions, and approval status. Do not assume that a hosting platform's license field resolves all upstream-rights questions.

For OpenAssistant Japanese, use the ng_translation indicator to exclude failed translations and manually sample for unnatural phrasing. Its rows are a message-tree dataset; do not treat each message as an independent conversation. Reconstruct root-to-leaf paths or use a verified chat-formatted conversion while preserving root IDs so sibling branches remain in the same split.

Never add private Trial Zero history, the encrypted vault, personal identifiers, or third-party private messages to general model training. Personal/project facts belong in the separate memory layer, not the language-model weights.

## Why this is not enough by itself

A small fine-tuning corpus cannot create broad Japanese language ability from random weights. A from-scratch model first needs substantial general-language next-token pretraining; supervised conversation fine-tuning then teaches response behavior. Keep these objectives and metrics separate.


## Source-license discrepancy requiring follow-up

The Multi-Relational Multi-Party Chat Corpus is not presently approved for SFT. The Hugging Face card advertises CC-BY-SA-4.0, but the committed dataset loader script declares CC BY-ND 4.0. Those terms are not interchangeable. Do not download, preprocess into a training derivative, or train on that corpus unless the maintainers clarify the controlling license in writing. Its intended use restrictions also prohibit speaker identification and impersonation; no persona/personality/demographic data is to be used for Zerochi.

The initial practical candidate is OpenAssistant Japanese, whose dataset card declares Apache-2.0 and identifies itself as machine-translated. Its upstream OpenAssistant/oasst1 dataset card also declares Apache-2.0. Keep source/revision/attribution metadata, remove rows marked ng_translation=1, inspect samples for unnatural translation, and reconstruct complete message-tree paths rather than treating individual messages as isolated examples. The converter in prepare_oasst1_ja.py is built for this source format, but it has not yet been run on the full 139 MB data file.
