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
