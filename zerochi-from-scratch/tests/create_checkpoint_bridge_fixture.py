"""Generate temporary Python reference output for the browser checkpoint bridge test."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import torch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from export_webgpu import export_checkpoint
from model import ModelConfig, ZerochiGPT
from tokenizer import ByteBPETokenizer


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--expected", required=True)
    args = parser.parse_args()
    output, expected_path = Path(args.out), Path(args.expected)
    output.parent.mkdir(parents=True, exist_ok=True)
    expected_path.parent.mkdir(parents=True, exist_ok=True)

    torch.manual_seed(20261220)
    config = ModelConfig(vocab_size=262, block_size=16, n_layer=2, n_head=4, n_embd=16, dropout=0.0)
    model = ZerochiGPT(config).eval()
    tokenizer = ByteBPETokenizer()
    tokenizer_path = output.with_suffix(".tokenizer.json")
    tokenizer.save(tokenizer_path)
    checkpoint_path = output.with_suffix(".pt")
    checkpoint = {
        "model_state": model.state_dict(),
        "model_config": model.config_dict(),
        "step": 0,
        "train_loss": None,
        "val_loss": None,
        "training": {"pretrained_weights": False, "optimizer": None, "seed": 20261220},
    }
    torch.save(checkpoint, checkpoint_path)
    report = export_checkpoint(checkpoint_path, tokenizer_path, output)

    token_ids = [257, 260, 104, 105, 261]
    input_ids = torch.tensor([token_ids], dtype=torch.long)
    with torch.no_grad():
        logits, _ = model(input_ids)
    expected_path.write_text(json.dumps({
        "token_ids": token_ids,
        "logits": logits[0].tolist(),
        "model_config": model.config_dict(),
        "parameter_count": model.count_parameters(),
        "fixture_note": "Random initialization only; no training corpus or pretrained weights."
    }, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    main()
