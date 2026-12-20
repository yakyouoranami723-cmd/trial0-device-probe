"""Chat with a Zerochi checkpoint after conversation SFT."""
from __future__ import annotations

import argparse
from pathlib import Path

import torch

from model import ModelConfig, ZerochiGPT
from tokenizer import ByteBPETokenizer


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--tokenizer", required=True)
    parser.add_argument("--system", default="あなたは日本語で自然に会話するアシスタントです。分からないことは作らず、短く直接答えてください。")
    parser.add_argument("--question", default="こんにちは。")
    parser.add_argument("--max-new-tokens", type=int, default=80)
    parser.add_argument("--temperature", type=float, default=0.8)
    parser.add_argument("--top-k", type=int, default=30)
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    try:
        checkpoint = torch.load(args.checkpoint, map_location=device, weights_only=False)
    except TypeError:
        checkpoint = torch.load(args.checkpoint, map_location=device)
    if checkpoint.get("training", {}).get("pretrained_weights") is not False:
        raise ValueError("Checkpoint metadata does not confirm random initialization")

    tokenizer = ByteBPETokenizer.load(args.tokenizer)
    config = ModelConfig(**checkpoint["model_config"])
    if config.vocab_size != tokenizer.vocab_size:
        raise ValueError("Tokenizer and model vocabulary sizes differ")

    model = ZerochiGPT(config).to(device)
    model.load_state_dict(checkpoint["model_state"])
    model.eval()

    prompt = [
        tokenizer.special_id("bos"),
        tokenizer.special_id("system"),
        *tokenizer.encode(args.system),
        tokenizer.special_id("eos"),
        tokenizer.special_id("user"),
        *tokenizer.encode(args.question),
        tokenizer.special_id("eos"),
        tokenizer.special_id("assistant"),
    ]
    if len(prompt) >= config.block_size:
        raise ValueError(
            f"Prompt is {len(prompt)} tokens, but block_size is {config.block_size}. "
            "Use a shorter prompt or train a model with a larger context."
        )

    input_ids = torch.tensor([prompt], dtype=torch.long, device=device)
    with torch.no_grad():
        output = model.generate(
            input_ids,
            max_new_tokens=min(args.max_new_tokens, config.block_size),
            temperature=args.temperature,
            top_k=args.top_k,
            eos_id=tokenizer.special_id("eos"),
        )
    answer_ids = output[0, len(prompt) :].tolist()
    print(tokenizer.decode(answer_ids).strip())


if __name__ == "__main__":
    main()
