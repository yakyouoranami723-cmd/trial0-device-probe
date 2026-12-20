"""Supervised fine-tuning for reviewed Zerochi chat examples.

Input JSONL: one object per conversation, with a "messages" list whose items
have role=system/user/assistant and a string content. Only assistant content
and assistant EOS tokens contribute to the loss.
"""
from __future__ import annotations

import argparse
import json
import random
import time
from pathlib import Path

import torch

from model import ModelConfig, ZerochiGPT
from tokenizer import ByteBPETokenizer


def read_conversations(
    path: Path,
    expected_split: str,
) -> list[list[dict[str, str]]]:
    if not path.is_file():
        raise FileNotFoundError(f"Conversation dataset not found: {path}")
    conversations = []
    for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            record = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid JSON on line {line_number}: {exc}") from exc
        if not isinstance(record, dict):
            raise ValueError(f"Line {line_number} must contain a JSON object")
        metadata = record.get("metadata")
        if not isinstance(metadata, dict):
            raise ValueError(f"Line {line_number} is missing provenance metadata")
        required_metadata = ("source", "source_url", "revision", "license", "attribution")
        missing = [key for key in required_metadata if not metadata.get(key)]
        if missing or metadata.get("rights_reviewed") is not True or metadata.get("approved_for_training") is not True:
            raise ValueError(
                f"Line {line_number} is not approved provenance-reviewed data; missing/invalid: "
                + ", ".join(missing or ["rights_reviewed/approved_for_training"])
            )
        if metadata.get("split") != expected_split:
            raise ValueError(
                f"Line {line_number} declares split={metadata.get('split')!r}; expected {expected_split!r}"
            )
        messages = record.get("messages")
        if not isinstance(messages, list) or not messages:
            raise ValueError(f"Line {line_number} must contain a non-empty messages list")
        clean = []
        for message in messages:
            if not isinstance(message, dict):
                raise ValueError(f"Line {line_number} contains a non-object message")
            role = message.get("role")
            text = message.get("content")
            if role not in ("system", "user", "assistant") or not isinstance(text, str) or not text.strip():
                raise ValueError(f"Line {line_number} has an invalid role or empty content")
            clean.append({"role": role, "content": text})
        if not any(message["role"] == "user" for message in clean):
            raise ValueError(f"Line {line_number} has no user input")
        if not any(message["role"] == "assistant" for message in clean):
            raise ValueError(f"Line {line_number} has no assistant answer to learn")
        conversations.append(clean)
    if not conversations:
        raise ValueError(f"No conversations found in {expected_split} split")
    return conversations


def conversation_signature(messages: list[dict[str, str]]) -> str:
    payload = json.dumps(messages, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return __import__("hashlib").sha256(payload.encode("utf-8")).hexdigest()


def make_windows(
    conversations: list[list[dict[str, str]]],
    tokenizer: ByteBPETokenizer,
    block_size: int,
    stride: int | None = None,
) -> list[tuple[list[int], list[int]]]:
    if block_size < 2:
        raise ValueError("block_size must be at least 2")
    step = stride if stride is not None else max(1, block_size // 2)
    if step < 1:
        raise ValueError("stride must be positive")
    windows: list[tuple[list[int], list[int]]] = []
    pad_id = tokenizer.special_id("pad")
    for conversation in conversations:
        token_ids, loss_mask = tokenizer.encode_chat(conversation)
        for start in range(0, max(1, len(token_ids) - 1), step):
            target_part = token_ids[start + 1 : start + block_size + 1]
            if not target_part:
                continue
            input_part = token_ids[start : start + len(target_part)]
            target_mask = loss_mask[start + 1 : start + 1 + len(target_part)]
            if not any(target_mask):
                continue
            labels = [
                token if target_mask[index] else -100
                for index, token in enumerate(target_part)
            ]
            padding = block_size - len(target_part)
            if padding > 0:
                input_part = input_part + [pad_id] * padding
                labels = labels + [-100] * padding
            if len(input_part) != block_size or len(labels) != block_size:
                raise AssertionError("SFT window padding produced an invalid shape")
            windows.append((input_part, labels))
    return windows


def batch_windows(
    windows: list[tuple[list[int], list[int]]],
    batch_size: int,
    device: torch.device,
) -> tuple[torch.Tensor, torch.Tensor]:
    selected = random.choices(windows, k=batch_size)
    x = torch.tensor([item[0] for item in selected], dtype=torch.long, device=device)
    y = torch.tensor([item[1] for item in selected], dtype=torch.long, device=device)
    return x, y


@torch.no_grad()
def evaluate(model, windows, batch_size, device, batches=8) -> float:
    model.eval()
    values = []
    for _ in range(batches):
        x, y = batch_windows(windows, batch_size, device)
        _, loss = model(x, y)
        if loss is not None and torch.isfinite(loss):
            values.append(float(loss.item()))
    model.train()
    return sum(values) / max(1, len(values))


def main() -> None:
    parser = argparse.ArgumentParser(description="Fine-tune a Zerochi checkpoint on reviewed chat data.")
    parser.add_argument("--base-checkpoint", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--data", required=True, help="Prepared train.jsonl")
    parser.add_argument("--validation-data", required=True, help="Prepared validation.jsonl; test.jsonl remains untouched")
    parser.add_argument("--out", default="runs/chat-sft")
    parser.add_argument("--steps", type=int, default=200)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--learning-rate", type=float, default=1e-4)
    parser.add_argument("--eval-interval", type=int, default=25)
    parser.add_argument("--seed", type=int, default=20261221)
    args = parser.parse_args()

    random.seed(args.seed)
    torch.manual_seed(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Device: {device}")

    try:
        base = torch.load(args.base_checkpoint, map_location=device, weights_only=False)
    except TypeError:
        base = torch.load(args.base_checkpoint, map_location=device)
    if base.get("training", {}).get("pretrained_weights") is not False:
        raise ValueError("Base checkpoint does not confirm random initialization")

    tokenizer = ByteBPETokenizer.load(args.tokenizer)
    config = ModelConfig(**base["model_config"])
    if tokenizer.vocab_size != config.vocab_size:
        raise ValueError("Tokenizer and checkpoint vocabulary sizes do not match")

    train_conversations = read_conversations(Path(args.data), expected_split="train")
    validation_conversations = read_conversations(
        Path(args.validation_data), expected_split="validation"
    )
    train_signatures = {conversation_signature(item) for item in train_conversations}
    validation_signatures = {conversation_signature(item) for item in validation_conversations}
    overlap = train_signatures.intersection(validation_signatures)
    if overlap:
        raise ValueError(
            f"Train/validation data leakage detected: {len(overlap)} identical conversations appear in both splits"
        )

    train_windows = make_windows(train_conversations, tokenizer, config.block_size)
    val_windows = make_windows(validation_conversations, tokenizer, config.block_size)
    if not train_windows:
        raise ValueError("No assistant-answer training windows were created")
    if not val_windows:
        raise ValueError("No assistant-answer validation windows were created; refusing to reuse train windows")
    print(
        f"Train conversations: {len(train_conversations)} | "
        f"Validation conversations: {len(validation_conversations)} | "
        f"Train windows: {len(train_windows)} | Validation windows: {len(val_windows)}"
    )

    model = ZerochiGPT(config).to(device)
    model.load_state_dict(base["model_state"])
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate, weight_decay=0.01)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    best_val = float("inf")
    started = time.time()

    for step in range(1, args.steps + 1):
        model.train()
        x, y = batch_windows(train_windows, args.batch_size, device)
        _, loss = model(x, y)
        if loss is None or not torch.isfinite(loss):
            raise RuntimeError(f"Non-finite SFT loss at step {step}")
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()

        if step == 1 or step % args.eval_interval == 0 or step == args.steps:
            val_loss = evaluate(model, val_windows, args.batch_size, device)
            print(
                f"SFT step {step:4d}/{args.steps} | "
                f"train loss {float(loss.item()):.4f} | "
                f"val loss {val_loss:.4f} | {time.time() - started:.1f}s"
            )
            checkpoint = {
                "model_state": model.state_dict(),
                "model_config": model.config_dict(),
                "step": step,
                "val_loss": val_loss,
                "training": {
                    **base.get("training", {}),
                    "pretrained_weights": False,
                    "supervised_finetuning": True,
                    "base_checkpoint": str(args.base_checkpoint),
                    "conversation_file": str(args.data),
                    "validation_file": str(args.validation_data),
                    "validation_policy": "separate provenance-reviewed split; no train fallback",
                    "seed": args.seed,
                },
            }
            torch.save(checkpoint, out_dir / "latest.pt")
            if val_loss < best_val:
                best_val = val_loss
                torch.save(checkpoint, out_dir / "best.pt")

    print(f"Finished SFT. Best validation loss: {best_val:.4f}")
    print(f"Checkpoint: {out_dir / 'best.pt'}")


if __name__ == "__main__":
    main()
