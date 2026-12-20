"""Evaluate a fine-tuned Zerochi checkpoint on a held-out test JSONL.

The test split is only read, never used for gradient updates. Output includes
generated replies alongside references for manual review; automatic loss is
reported separately and is not treated as a conversation-quality score.
"""
from __future__ import annotations

import argparse
import json
import random
import time
from pathlib import Path

import torch
import torch.nn.functional as F

from finetune import make_windows, read_conversations
from model import ModelConfig, ZerochiGPT
from tokenizer import ByteBPETokenizer


def load_checkpoint(path: Path, device: torch.device) -> tuple[ZerochiGPT, dict]:
    try:
        checkpoint = torch.load(path, map_location=device, weights_only=False)
    except TypeError:
        checkpoint = torch.load(path, map_location=device)
    if checkpoint.get("training", {}).get("pretrained_weights") is not False:
        raise ValueError("Checkpoint metadata does not confirm random initialization")
    config = ModelConfig(**checkpoint["model_config"])
    model = ZerochiGPT(config).to(device)
    model.load_state_dict(checkpoint["model_state"])
    model.eval()
    return model, checkpoint


def make_generation_prompt(
    messages: list[dict[str, str]],
    tokenizer: ByteBPETokenizer,
    block_size: int,
    system_prompt: str,
) -> tuple[list[int], str]:
    if not messages or messages[-1]["role"] != "assistant":
        raise ValueError("Test conversation must end with an assistant reference answer")
    reference = messages[-1]["content"]
    context_messages = messages[:-1]
    if not any(item["role"] == "user" for item in context_messages):
        raise ValueError("Test conversation must contain a user message before the reference")

    if not context_messages or context_messages[0]["role"] != "system":
        context_messages = [{"role": "system", "content": system_prompt}] + context_messages

    role_ids = {
        "system": tokenizer.special_id("system"),
        "user": tokenizer.special_id("user"),
        "assistant": tokenizer.special_id("assistant"),
    }
    eos_id = tokenizer.special_id("eos")
    ids = [tokenizer.special_id("bos")]
    for item in context_messages:
        role = item["role"]
        ids.append(role_ids[role])
        ids.extend(tokenizer.encode(item["content"]))
        ids.append(eos_id)
    ids.append(tokenizer.special_id("assistant"))

    # Keep the newest context and the assistant role marker. This is an
    # explicit context-window truncation, not a memory retrieval mechanism.
    ids = ids[-block_size:]
    if ids[-1] != tokenizer.special_id("assistant"):
        ids[-1] = tokenizer.special_id("assistant")
    return ids, reference


@torch.no_grad()
def masked_test_loss(
    model: ZerochiGPT,
    conversations: list[list[dict[str, str]]],
    tokenizer: ByteBPETokenizer,
    batch_size: int,
    device: torch.device,
) -> dict[str, float | int]:
    # Use non-overlapping prediction targets so each assistant token contributes
    # exactly once to held-out NLL/perplexity.
    windows = make_windows(
        conversations,
        tokenizer,
        model.config.block_size,
        stride=model.config.block_size,
    )
    if not windows:
        raise ValueError("No assistant-target windows could be created from the test split")

    total_nll = 0.0
    total_tokens = 0
    for start in range(0, len(windows), batch_size):
        subset = windows[start : start + batch_size]
        x = torch.tensor([item[0] for item in subset], dtype=torch.long, device=device)
        y = torch.tensor([item[1] for item in subset], dtype=torch.long, device=device)
        logits, _ = model(x)
        loss_sum = F.cross_entropy(
            logits.reshape(-1, logits.size(-1)),
            y.reshape(-1),
            ignore_index=-100,
            reduction="sum",
        )
        token_count = int((y != -100).sum().item())
        total_nll += float(loss_sum.item())
        total_tokens += token_count
    mean_loss = total_nll / max(1, total_tokens)
    return {
        "windows": len(windows),
        "assistant_target_tokens": total_tokens,
        "mean_nll": mean_loss,
        "perplexity": float(torch.exp(torch.tensor(mean_loss)).item()),
    }


@torch.no_grad()
def generate_test_replies(
    model: ZerochiGPT,
    tokenizer: ByteBPETokenizer,
    conversations: list[list[dict[str, str]]],
    max_examples: int,
    max_new_tokens: int,
    temperature: float,
    top_k: int,
    seed: int,
    system_prompt: str,
    device: torch.device,
) -> list[dict[str, str]]:
    random.seed(seed)
    torch.manual_seed(seed)
    outputs = []
    for index, messages in enumerate(conversations[:max_examples]):
        prompt_ids, reference = make_generation_prompt(
            messages, tokenizer, model.config.block_size, system_prompt
        )
        input_ids = torch.tensor([prompt_ids], dtype=torch.long, device=device)
        generated = model.generate(
            input_ids,
            max_new_tokens=min(max_new_tokens, model.config.block_size),
            temperature=temperature,
            top_k=top_k,
            eos_id=tokenizer.special_id("eos"),
        )
        new_ids = generated[0, len(prompt_ids) :].tolist()
        outputs.append({
            "test_index": str(index),
            "generated": tokenizer.decode(new_ids).strip(),
            "reference": reference,
            "prompt_messages": json.dumps(messages[:-1], ensure_ascii=False),
        })
    return outputs


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate Zerochi on held-out test conversations.")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--test-data", required=True, help="Prepared test.jsonl; never used for training")
    parser.add_argument("--out", default="runs/evaluation/test-predictions.jsonl")
    parser.add_argument("--max-examples", type=int, default=100)
    parser.add_argument("--max-new-tokens", type=int, default=80)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--temperature", type=float, default=0.7)
    parser.add_argument("--top-k", type=int, default=30)
    parser.add_argument("--seed", type=int, default=20261222)
    parser.add_argument(
        "--system",
        default="あなたは日本語で自然に会話するアシスタントです。分からないことは作らず、相手の発言と前後の文脈に具体的に答えてください。",
    )
    args = parser.parse_args()

    if args.max_examples < 1 or args.max_new_tokens < 1 or args.batch_size < 1:
        parser.error("max-examples, max-new-tokens and batch-size must be positive")

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model, checkpoint = load_checkpoint(Path(args.checkpoint), device)
    tokenizer = ByteBPETokenizer.load(args.tokenizer)
    if model.config.vocab_size != tokenizer.vocab_size:
        raise ValueError("Tokenizer and model vocabulary sizes differ")

    test_conversations = read_conversations(Path(args.test_data), expected_split="test")
    started = time.time()
    loss_metrics = masked_test_loss(
        model, test_conversations, tokenizer, args.batch_size, device
    )
    generations = generate_test_replies(
        model=model,
        tokenizer=tokenizer,
        conversations=test_conversations,
        max_examples=args.max_examples,
        max_new_tokens=args.max_new_tokens,
        temperature=args.temperature,
        top_k=args.top_k,
        seed=args.seed,
        system_prompt=args.system,
        device=device,
    )

    output_path = Path(args.out)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(
        "".join(json.dumps(item, ensure_ascii=False) + "\n" for item in generations),
        encoding="utf-8",
    )
    report = {
        "checkpoint": str(args.checkpoint),
        "checkpoint_step": checkpoint.get("step"),
        "test_data": str(args.test_data),
        "test_conversations": len(test_conversations),
        "generations_written": len(generations),
        "loss_metrics": loss_metrics,
        "generation": {
            "temperature": args.temperature,
            "top_k": args.top_k,
            "max_new_tokens": args.max_new_tokens,
            "seed": args.seed,
        },
        "elapsed_seconds": round(time.time() - started, 3),
        "prediction_file": str(output_path),
        "quality_note": "Perplexity measures next-token prediction only. It is not a naturalness, relevance, or multi-turn conversation score. Manually review generated/reference pairs.",
    }
    report_path = output_path.with_suffix(".report.json")
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
