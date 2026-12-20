"""Export a ZerochiGPT checkpoint to a browser-friendly FP32 WebGPU package.

Only project-owned checkpoints should be passed to torch.load. PyTorch Linear
weights are [out_features, in_features]; the browser consumes [in_features,
out_features], so each Linear weight is transposed exactly once.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import struct
from pathlib import Path
from typing import Any

import torch

from model import ModelConfig, ZerochiGPT
from tokenizer import ByteBPETokenizer

MAGIC = b"ZCWB"
SCHEMA_VERSION = 1


def _canonical_json(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")


def _tensor_sources(n_layer: int) -> list[tuple[str, str, bool]]:
    result = [
        ("token_embedding.weight", "token_embedding.weight", False),
        ("position_embedding.weight", "position_embedding.weight", False),
    ]
    for layer in range(n_layer):
        p = f"blocks.{layer}."
        result.extend([
            (p + "norm_attention.weight", p + "norm_attention.weight", False),
            (p + "norm_attention.bias", p + "norm_attention.bias", False),
            (p + "attention.qkv.weight", p + "attention.qkv.weight", True),
            (p + "attention.qkv.bias", p + "attention.qkv.bias", False),
            (p + "attention.projection.weight", p + "attention.projection.weight", True),
            (p + "attention.projection.bias", p + "attention.projection.bias", False),
            (p + "norm_ffn.weight", p + "norm_ffn.weight", False),
            (p + "norm_ffn.bias", p + "norm_ffn.bias", False),
            (p + "feed_forward.layers.0.weight", p + "feed_forward.layers.0.weight", True),
            (p + "feed_forward.layers.0.bias", p + "feed_forward.layers.0.bias", False),
            (p + "feed_forward.layers.2.weight", p + "feed_forward.layers.2.weight", True),
            (p + "feed_forward.layers.2.bias", p + "feed_forward.layers.2.bias", False),
        ])
    result.extend([
        ("final_norm.weight", "final_norm.weight", False),
        ("final_norm.bias", "final_norm.bias", False),
    ])
    return result


def build_package(checkpoint: dict[str, Any], tokenizer_payload: dict[str, Any]) -> bytes:
    if not isinstance(checkpoint, dict) or "model_state" not in checkpoint or "model_config" not in checkpoint:
        raise ValueError("Checkpoint must contain model_state and model_config")
    training = checkpoint.get("training") or {}
    if training.get("pretrained_weights") is True:
        raise ValueError("Refusing to export a checkpoint marked as pretrained")

    config = ModelConfig(**checkpoint["model_config"])
    config.validate()
    if config.block_size > 64 or config.n_embd > 512 or config.vocab_size > 8192 or config.n_layer > 8:
        raise ValueError("Model exceeds the current bounded browser decoder limits")

    if (tokenizer_payload.get("schema_version") != 1 or
        tokenizer_payload.get("type") != "zerochi-byte-bpe" or
        tokenizer_payload.get("base_vocab_size") != 262):
        raise ValueError("Unsupported tokenizer manifest")
    expected_specials = {"pad": 256, "bos": 257, "eos": 258, "system": 259, "user": 260, "assistant": 261}
    if tokenizer_payload.get("special_tokens") != expected_specials:
        raise ValueError("Tokenizer special-token IDs are incompatible")
    tokenizer = ByteBPETokenizer(tokenizer_payload.get("merges", []))
    if tokenizer.vocab_size != int(tokenizer_payload.get("vocab_size", -1)) or tokenizer.vocab_size != config.vocab_size:
        raise ValueError("Tokenizer and model vocabulary sizes do not match")

    incoming_state = checkpoint["model_state"]
    if "token_embedding.weight" not in incoming_state or "output_head.weight" not in incoming_state:
        raise ValueError("Checkpoint is missing the tied input/output embedding tensors")
    if not torch.equal(incoming_state["token_embedding.weight"], incoming_state["output_head.weight"]):
        raise ValueError("Checkpoint input/output embedding tensors are not tied identically")

    model = ZerochiGPT(config)
    try:
        model.load_state_dict(incoming_state, strict=True)
    except Exception as exc:
        raise ValueError(f"Checkpoint state does not match ZerochiGPT: {exc}") from exc
    state = model.state_dict()
    if not torch.equal(state["token_embedding.weight"], state["output_head.weight"]):
        raise ValueError("Tied output_head.weight must exactly equal token_embedding.weight")

    parts: list[bytes] = []
    tensors: dict[str, dict[str, Any]] = {}
    offset = 0
    for export_name, source_name, transpose in _tensor_sources(config.n_layer):
        if source_name not in state:
            raise ValueError(f"Missing model tensor: {source_name}")
        value = state[source_name].detach().to(device="cpu", dtype=torch.float32)
        if transpose:
            if value.ndim != 2:
                raise ValueError(f"Expected matrix tensor: {source_name}")
            value = value.transpose(0, 1)
        value = value.contiguous()
        if not torch.isfinite(value).all().item():
            raise ValueError(f"Non-finite values found in {export_name}")
        raw = value.numpy().astype("<f4", copy=False).tobytes(order="C")
        tensors[export_name] = {
            "shape": list(value.shape),
            "offset": offset,
            "nbytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
        }
        parts.append(raw)
        offset += len(raw)

    payload = b"".join(parts)
    manifest = {
        "schema_version": SCHEMA_VERSION,
        "format": "zerochi-webgpu-checkpoint",
        "dtype": "float32",
        "endianness": "little",
        "model_config": {
            "vocab_size": config.vocab_size,
            "block_size": config.block_size,
            "n_layer": config.n_layer,
            "n_head": config.n_head,
            "n_embd": config.n_embd,
            "dropout": config.dropout,
        },
        "tokenizer": tokenizer_payload,
        "tokenizer_sha256": hashlib.sha256(_canonical_json(tokenizer_payload)).hexdigest(),
        "checkpoint": {
            "step": int(checkpoint.get("step", 0)),
            "train_loss": checkpoint.get("train_loss"),
            "val_loss": checkpoint.get("val_loss"),
            "pretrained_weights": training.get("pretrained_weights"),
            "optimizer": training.get("optimizer"),
            "train_corpus_sha256": training.get("train_corpus_sha256"),
        },
        "tied_weights": {"output_head.weight": "token_embedding.weight"},
        "tensor_count": len(tensors),
        "tensors": tensors,
        "payload_nbytes": len(payload),
        "payload_sha256": hashlib.sha256(payload).hexdigest(),
    }
    header = _canonical_json(manifest)
    if len(header) > 16 * 1024 * 1024:
        raise ValueError("Manifest is unexpectedly large")
    return MAGIC + struct.pack("<I", len(header)) + header + payload


def export_checkpoint(checkpoint_path: str | Path, tokenizer_path: str | Path, output_path: str | Path) -> dict[str, Any]:
    checkpoint_file, tokenizer_file, destination = Path(checkpoint_path), Path(tokenizer_path), Path(output_path)
    if not checkpoint_file.is_file():
        raise FileNotFoundError(checkpoint_file)
    if not tokenizer_file.is_file():
        raise FileNotFoundError(tokenizer_file)
    checkpoint = torch.load(checkpoint_file, map_location="cpu", weights_only=True)
    tokenizer_payload = json.loads(tokenizer_file.read_text(encoding="utf-8"))
    package = build_package(checkpoint, tokenizer_payload)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(package)
    manifest_length = struct.unpack("<I", package[4:8])[0]
    manifest = json.loads(package[8:8 + manifest_length].decode("utf-8"))
    return {
        "output": str(destination),
        "package_bytes": len(package),
        "payload_bytes": manifest["payload_nbytes"],
        "tensor_count": manifest["tensor_count"],
        "model_config": manifest["model_config"],
        "tokenizer_sha256": manifest["tokenizer_sha256"],
        "payload_sha256": manifest["payload_sha256"],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Export a ZerochiGPT checkpoint for browser WebGPU inference.")
    parser.add_argument("--checkpoint", required=True, help="Trusted project-owned .pt checkpoint")
    parser.add_argument("--tokenizer", required=True, help="Matching tokenizer.json")
    parser.add_argument("--out", required=True, help="Output .zcwb package path")
    args = parser.parse_args()
    print(json.dumps(export_checkpoint(args.checkpoint, args.tokenizer, args.out), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
