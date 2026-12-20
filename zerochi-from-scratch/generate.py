"""Run a basic next-token generation test with a Zerochi-trained checkpoint."""
from __future__ import annotations

import argparse
from pathlib import Path

import torch

from model import ModelConfig, ZerochiGPT
from tokenizer import ByteBPETokenizer


def load_checkpoint(path: Path, device: torch.device):
    try:
        checkpoint = torch.load(path, map_location=device, weights_only=False)
    except TypeError:  # compatibility with older PyTorch versions
        checkpoint = torch.load(path, map_location=device)
    if checkpoint.get("training", {}).get("pretrained_weights") is not False:
        raise ValueError("Checkpoint metadata does not confirm random initialization")
    config = ModelConfig(**checkpoint["model_config"])
    model = ZerochiGPT(config).to(device)
    model.load_state_dict(checkpoint["model_state"])
    model.eval()
    return model


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkpoint", default="runs/smoke/best.pt")
    parser.add_argument("--tokenizer", default="runs/smoke/tokenizer.json")
    parser.add_argument("--prompt", default="会話では、")
    parser.add_argument("--max-new-tokens", type=int, default=40)
    parser.add_argument("--temperature", type=float, default=0.8)
    parser.add_argument("--top-k", type=int, default=30)
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    model = load_checkpoint(Path(args.checkpoint), device)
    tokenizer = ByteBPETokenizer.load(args.tokenizer)
    prompt_ids = [tokenizer.special_id("bos"), *tokenizer.encode(args.prompt)]
    prompt_ids = prompt_ids[-model.config.block_size :]
    input_ids = torch.tensor([prompt_ids], dtype=torch.long, device=device)
    with torch.no_grad():
        output = model.generate(
            input_ids,
            max_new_tokens=args.max_new_tokens,
            temperature=args.temperature,
            top_k=args.top_k,
            eos_id=tokenizer.special_id("eos"),
        )
    generated = output[0, len(prompt_ids) :].tolist()
    print(tokenizer.decode(generated))


if __name__ == "__main__":
    main()
