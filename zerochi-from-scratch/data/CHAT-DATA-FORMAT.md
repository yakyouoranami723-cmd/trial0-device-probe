# Conversation SFT data format

Use one JSON object per line (JSONL). Each row represents one complete short conversation.

```json
{"messages":[{"role":"system","content":"あなたは日本語で自然に会話するアシスタントです。"},{"role":"user","content":"こんにちは。"},{"role":"assistant","content":"こんにちは。今日は何を話そうか？"}]}
{"messages":[{"role":"system","content":"分からないことは作らず、不明と伝えてください。"},{"role":"user","content":"記録にない予定を覚えている？"},{"role":"assistant","content":"記録にない予定は確認できないよ。"}]}
```

Allowed roles: `system`, `user`, `assistant`.

The SFT script applies loss only to assistant response tokens and the assistant end-of-turn token. System/user tokens remain context, not target answers.

## Review checklist

Before training, each conversation must be:
- original, licensed for this use, or deliberately approved by its rights holder;
- accurate and natural Japanese;
- free of private information unless there is a separately approved, privacy-reviewed training plan;
- free of unsupported claims and fabricated memories;
- representative of the intended response style.

Do not export private Trial Zero history or decrypt the existing vault for training. Keep personal/project memory in the separate memory layer; do not bake it into the general model.

A small SFT file does not create broad conversation ability. Use a train/validation split and inspect held-out answers.


## Current preparation contract

The two JSON examples above illustrate conversation roles, but they are **raw input examples**, not directly trainable records. Before SFT, every input line must pass through prepare_chat_data.py with a manually reviewed source/revision/license/attribution record.

The prepared train.jsonl, validation.jsonl and test.jsonl files include metadata fields:
- source, source_url, revision, license and attribution;
- rights_reviewed and approved_for_training;
- group_id and content_sha256;
- split (train, validation or test).

The SFT script refuses raw records without these fields, refuses a record whose split label does not match the file supplied, and refuses overlapping exact conversations between train and validation. Keep test.jsonl separate and use eval_chat.py only after model training is complete.

For OpenAssistant Japanese, first use prepare_oasst1_ja.py to reconstruct root-to-leaf conversation paths from its message-tree source. Never treat message rows independently; use the message_tree_id as the group identifier so sibling paths stay in the same split. The converter only uses text_ja and drops translation-failure branches.
