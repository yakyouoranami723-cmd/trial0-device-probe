"""Train ZerochiGPT from random initialization on a plain UTF-8 text corpus."""
from __future__ import annotations

import argparse
import hashlib
import json
import random
import time
from pathlib import Path

import torch

from model import ModelConfig, ZerochiGPT
from tokenizer import ByteBPETokenizer


def read_documents(path: Path) -> list[str]:
    if not path.is_file():
        raise FileNotFoundError(f"Training corpus not found: {path}")
    text = path.read_text(encoding="utf-8")
    documents = [part.strip() for part in text.splitlines() if part.strip()]
    if len(documents) < 2:
        documents = [part.strip() for part in text.split("\n\n") if part.strip()]
    if not documents:
        raise ValueError("The corpus is empty")
    return documents


def split_documents(
    documents: list[str],
    seed: int,
    validation_ratio: float = 0.1,
) -> tuple[list[str], list[str]]:
    """Split at document boundaries before fitting the tokenizer."""
    if len(documents) < 2:
        raise ValueError("At least two independent documents are required for a held-out validation split")
    if not 0.0 < validation_ratio < 0.5:
        raise ValueError("validation_ratio must be greater than 0 and below 0.5")
    shuffled = list(documents)
    random.Random(seed).shuffle(shuffled)
    validation_count = max(1, int(round(len(shuffled) * validation_ratio)))
    validation_count = min(validation_count, len(shuffled) - 1)
    return shuffled[validation_count:], shuffled[:validation_count]


def encode_documents(tokenizer: ByteBPETokenizer, documents: list[str]) -> list[list[int]]:
    bos_id = tokenizer.special_id("bos")
    eos_id = tokenizer.special_id("eos")
    return [[bos_id, *tokenizer.encode(document), eos_id] for document in documents]


def fingerprint_documents(documents: list[str]) -> str:
    digest = hashlib.sha256()
    for document in documents:
        digest.update(document.encode("utf-8"))
        digest.update(b"\n")
    return digest.hexdigest()


def make_stream(documents: list[list[int]]) -> torch.Tensor:
    flattened = [token for document in documents for token in document]
    return torch.tensor(flattened, dtype=torch.long)


def get_batch(data: torch.Tensor, block_size: int, batch_size: int, device: torch.device):
    if data.numel() <= block_size + 1:
        raise ValueError(
            f"Not enough tokens ({data.numel()}) for block_size={block_size}; "
            "add more corpus text or lower block_size."
        )
    starts = torch.randint(0, data.numel() - block_size - 1, (batch_size,))
    x = torch.stack([data[int(i) : int(i) + block_size] for i in starts])
    y = torch.stack([data[int(i) + 1 : int(i) + block_size + 1] for i in starts])
    return x.to(device), y.to(device)


@torch.no_grad()
def estimate_loss(
    model: ZerochiGPT,
    train_data: torch.Tensor,
    val_data: torch.Tensor,
    block_size: int,
    batch_size: int,
    device: torch.device,
    eval_batches: int = 8,
) -> dict[str, float]:
    model.eval()
    results: dict[str, float] = {}
    for name, data in (("train", train_data), ("val", val_data)):
        losses = []
        for _ in range(eval_batches):
            x, y = get_batch(data, block_size, batch_size, device)
            _, loss = model(x, y)
            if loss is not None:
                losses.append(float(loss.item()))
        results[name] = sum(losses) / max(1, len(losses))
    model.train()
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Train a small Zerochi language model from random weights.")
    parser.add_argument("--data", default="data/smoke_test.txt")
    parser.add_argument("--out", default="runs/smoke")
    parser.add_argument("--vocab-size", type=int, default=384)
    parser.add_argument("--block-size", type=int, default=64)
    parser.add_argument("--n-layer", type=int, default=2)
    parser.add_argument("--n-head", type=int, default=4)
    parser.add_argument("--n-embd", type=int, default=96)
    parser.add_argument("--dropout", type=float, default=0.1)
    parser.add_argument("--steps", type=int, default=100)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--learning-rate", type=float, default=3e-4)
    parser.add_argument("--weight-decay", type=float, default=0.01)
    parser.add_argument("--eval-interval", type=int, default=20)
    parser.add_argument("--seed", type=int, default=20261220)
    parser.add_argument("--validation-ratio", type=float, default=0.1)
    parser.add_argument("--device", choices=("auto", "cpu", "cuda"), default="auto")
    parser.add_argument("--reuse-tokenizer", action="store_true", help="Explicitly reuse the tokenizer already saved in --out")
    args = parser.parse_args()

    if args.steps < 1 or args.batch_size < 1 or args.eval_interval < 1:
        parser.error("steps, batch-size, and eval-interval must be positive")

    random.seed(args.seed)
    torch.manual_seed(args.seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(args.seed)

    if args.device == "cuda" and not torch.cuda.is_available():
        raise RuntimeError("CUDA was requested but is not available in this runtime")
    device = torch.device(
        "cuda" if args.device == "cuda" or (args.device == "auto" and torch.cuda.is_available()) else "cpu"
    )
    print(f"Device: {device}")
    print("Pretrained weights: NONE (all model weights are randomly initialized)")

    data_path = Path(args.data)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    documents = read_documents(data_path)
    train_documents, validation_documents = split_documents(
        documents, args.seed, args.validation_ratio
    )
    tokenizer_path = out_dir / "tokenizer.json"
    tokenizer_manifest_path = out_dir / "tokenizer_manifest.json"
    train_corpus_sha256 = fingerprint_documents(train_documents)
    if tokenizer_path.exists():
        if not args.reuse_tokenizer:
            raise FileExistsError(
                f"Tokenizer already exists at {tokenizer_path}. "
                "Use a new --out directory for a fresh corpus, or pass --reuse-tokenizer explicitly."
            )
        if not tokenizer_manifest_path.is_file():
            raise ValueError(
                "Cannot safely reuse this tokenizer: tokenizer_manifest.json is missing. "
                "Use a new --out directory or restore its matching manifest."
            )
        tokenizer_manifest = json.loads(tokenizer_manifest_path.read_text(encoding="utf-8"))
        if tokenizer_manifest.get("train_corpus_sha256") != train_corpus_sha256:
            raise ValueError(
                "Tokenizer was fitted on a different training corpus. "
                "Use a fresh output directory instead of reusing it."
            )
        if tokenizer_manifest.get("requested_vocab_size") != args.vocab_size:
            raise ValueError(
                "Tokenizer was created with a different requested vocabulary size. "
                "Use a fresh output directory instead of reusing it."
            )
        if tokenizer_manifest.get("split_seed") != args.seed:
            raise ValueError(
                "Tokenizer was created with a different data split seed. "
                "Use a fresh output directory instead of reusing it."
            )
        tokenizer_file_sha256 = hashlib.sha256(tokenizer_path.read_bytes()).hexdigest()
        if tokenizer_manifest.get("tokenizer_file_sha256") != tokenizer_file_sha256:
            raise ValueError("Tokenizer file does not match its manifest; refusing to reuse it.")
        print(f"Explicitly reusing verified tokenizer: {tokenizer_path}")
        tokenizer = ByteBPETokenizer.load(tokenizer_path)
    else:
        print(
            f"Training byte-BPE tokenizer on training documents only "
            f"({len(train_documents)} documents; validation is held out)..."
        )
        tokenizer = ByteBPETokenizer.train(train_documents, vocab_size=args.vocab_size)
        tokenizer.save(tokenizer_path)
        tokenizer_manifest = {
            "schema_version": 1,
            "tokenizer_type": "zerochi-byte-bpe",
            "vocab_size": tokenizer.vocab_size,
            "requested_vocab_size": args.vocab_size,
            "split_seed": args.seed,
            "train_corpus_sha256": train_corpus_sha256,
            "train_document_count": len(train_documents),
            "validation_documents_excluded": True,
            "pretrained_vocabulary": False,
            "seed": args.seed,
            "tokenizer_file_sha256": hashlib.sha256(tokenizer_path.read_bytes()).hexdigest(),
        }
        tokenizer_manifest_path.write_text(
            json.dumps(tokenizer_manifest, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
    print(f"Tokenizer vocabulary: {tokenizer.vocab_size}")

    train_docs = encode_documents(tokenizer, train_documents)
    val_docs = encode_documents(tokenizer, validation_documents)
    train_data, val_data = make_stream(train_docs), make_stream(val_docs)
    if train_data.numel() <= args.block_size + 1:
        raise ValueError("Training corpus is too short for this block size")
    if val_data.numel() <= args.block_size + 1:
        raise ValueError(
            "Held-out validation corpus is too short for this block size. "
            "Add independent validation documents or reduce --block-size; training data is never reused as validation."
        )

    config = ModelConfig(
        vocab_size=tokenizer.vocab_size,
        block_size=args.block_size,
        n_layer=args.n_layer,
        n_head=args.n_head,
        n_embd=args.n_embd,
        dropout=args.dropout,
    )
    config.validate()
    model = ZerochiGPT(config).to(device)
    print(f"Parameters: {model.count_parameters():,}")
    print(f"Train tokens: {train_data.numel():,} | Validation tokens: {val_data.numel():,}")

    optimizer = torch.optim.AdamW(
        model.parameters(),
        lr=args.learning_rate,
        weight_decay=args.weight_decay,
        betas=(0.9, 0.95),
    )
    best_val = float("inf")
    started = time.time()
    history = []

    for step in range(1, args.steps + 1):
        model.train()
        x, y = get_batch(train_data, args.block_size, args.batch_size, device)
        _, loss = model(x, y)
        if loss is None or not torch.isfinite(loss):
            raise RuntimeError(f"Non-finite training loss at step {step}")
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()

        if step == 1 or step % args.eval_interval == 0 or step == args.steps:
            metrics = estimate_loss(
                model, train_data, val_data, args.block_size, args.batch_size, device
            )
            elapsed = time.time() - started
            record = {"step": step, **metrics, "elapsed_seconds": round(elapsed, 2)}
            history.append(record)
            print(
                f"step {step:4d}/{args.steps} | "
                f"train loss {metrics['train']:.4f} | "
                f"val loss {metrics['val']:.4f} | "
                f"{elapsed:.1f}s"
            )
            checkpoint = {
                "model_state": model.state_dict(),
                "model_config": model.config_dict(),
                "step": step,
                "train_loss": metrics["train"],
                "val_loss": metrics["val"],
                "training": {
                    "seed": args.seed,
                    "data_file": str(data_path),
                    "data_documents": len(documents),
                    "train_documents": len(train_documents),
                    "validation_documents": len(validation_documents),
                    "validation_ratio": args.validation_ratio,
                    "tokenizer_fit_scope": "train_documents_only",
                    "train_corpus_sha256": train_corpus_sha256,
                    "tokenizer_manifest": str(tokenizer_manifest_path),
                    "pretrained_weights": False,
                    "optimizer": "AdamW",
                },
            }
            torch.save(checkpoint, out_dir / "latest.pt")
            if metrics["val"] < best_val:
                best_val = metrics["val"]
                torch.save(checkpoint, out_dir / "best.pt")

    (out_dir / "training_history.json").write_text(
        json.dumps(history, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (out_dir / "run_config.json").write_text(
        json.dumps(vars(args), ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"Finished. Best validation loss: {best_val:.4f}")
    print(f"Checkpoint: {out_dir / 'best.pt'}")


if __name__ == "__main__":
    main()
