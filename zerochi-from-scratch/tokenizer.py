"""Project-owned byte-level BPE tokenizer for Zerochi.

No pretrained vocabulary is loaded. All merge rules are learned from the
provided corpus. The 0..255 IDs are UTF-8 bytes; special IDs are reserved.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
from typing import Iterable, Sequence

SPECIAL_TOKENS = {
    "pad": 256,
    "bos": 257,
    "eos": 258,
    "system": 259,
    "user": 260,
    "assistant": 261,
}
BASE_VOCAB_SIZE = 262
SCHEMA_VERSION = 1


def _merge_pair(sequence: Sequence[int], pair: tuple[int, int], new_id: int) -> list[int]:
    """Merge non-overlapping occurrences of pair in a single left-to-right pass."""
    out: list[int] = []
    i = 0
    while i < len(sequence):
        if i + 1 < len(sequence) and sequence[i] == pair[0] and sequence[i + 1] == pair[1]:
            out.append(new_id)
            i += 2
        else:
            out.append(sequence[i])
            i += 1
    return out


class ByteBPETokenizer:
    def __init__(self, merges: Sequence[Sequence[int]] | None = None):
        self.merges: list[tuple[int, int]] = [
            (int(pair[0]), int(pair[1])) for pair in (merges or [])
        ]
        self.merge_to_id: dict[tuple[int, int], int] = {}
        self.pieces: list[bytes] = [bytes([value]) for value in range(256)]
        self.pieces.extend([b"", b"", b"", b"", b"", b""])  # reserved special IDs
        for offset, pair in enumerate(self.merges):
            left, right = pair
            if left >= len(self.pieces) or right >= len(self.pieces):
                raise ValueError(f"Merge {offset} references a token not yet defined: {pair}")
            new_id = BASE_VOCAB_SIZE + offset
            self.merge_to_id[pair] = new_id
            self.pieces.append(self.pieces[left] + self.pieces[right])

    @property
    def vocab_size(self) -> int:
        return BASE_VOCAB_SIZE + len(self.merges)

    @classmethod
    def train(
        cls,
        texts: Iterable[str],
        vocab_size: int = 512,
        min_pair_frequency: int = 2,
        max_training_bytes: int | None = 500_000,
    ) -> "ByteBPETokenizer":
        if vocab_size < BASE_VOCAB_SIZE:
            raise ValueError(f"vocab_size must be at least {BASE_VOCAB_SIZE}")
        if min_pair_frequency < 2:
            raise ValueError("min_pair_frequency must be >= 2")

        sequences: list[list[int]] = []
        used_bytes = 0
        for text in texts:
            raw = str(text).encode("utf-8")
            if max_training_bytes is not None:
                remaining = max_training_bytes - used_bytes
                if remaining <= 0:
                    break
                raw = raw[:remaining]
            if raw:
                sequences.append(list(raw))
                used_bytes += len(raw)

        if not sequences:
            raise ValueError("No non-empty UTF-8 training text was supplied")

        merges: list[tuple[int, int]] = []
        target_merges = vocab_size - BASE_VOCAB_SIZE
        while len(merges) < target_merges:
            counts: Counter[tuple[int, int]] = Counter()
            for sequence in sequences:
                if len(sequence) > 1:
                    counts.update(zip(sequence, sequence[1:]))
            if not counts:
                break

            pair, frequency = max(
                counts.items(),
                key=lambda item: (item[1], -item[0][0], -item[0][1]),
            )
            if frequency < min_pair_frequency:
                break

            new_id = BASE_VOCAB_SIZE + len(merges)
            next_sequences = [_merge_pair(sequence, pair, new_id) for sequence in sequences]
            if next_sequences == sequences:
                break
            merges.append(pair)
            sequences = next_sequences

        return cls(merges)

    def encode(self, text: str) -> list[int]:
        """Encode text losslessly into byte IDs followed by learned BPE merges."""
        sequence = list(str(text).encode("utf-8"))
        while len(sequence) > 1:
            best_rank: int | None = None
            best_pair: tuple[int, int] | None = None
            for left, right in zip(sequence, sequence[1:]):
                token_id = self.merge_to_id.get((left, right))
                if token_id is not None:
                    rank = token_id - BASE_VOCAB_SIZE
                    if best_rank is None or rank < best_rank:
                        best_rank = rank
                        best_pair = (left, right)
            if best_pair is None:
                break
            sequence = _merge_pair(sequence, best_pair, self.merge_to_id[best_pair])
        return sequence

    def decode(self, token_ids: Iterable[int]) -> str:
        """Decode regular and merged tokens; reserved control tokens are skipped."""
        output = bytearray()
        for raw_id in token_ids:
            token_id = int(raw_id)
            if 0 <= token_id < 256:
                output.append(token_id)
            elif BASE_VOCAB_SIZE <= token_id < len(self.pieces):
                output.extend(self.pieces[token_id])
            elif token_id in SPECIAL_TOKENS.values():
                continue
            else:
                raise ValueError(f"Token ID out of range: {token_id}")
        return output.decode("utf-8", errors="replace")

    def special_id(self, name: str) -> int:
        try:
            return SPECIAL_TOKENS[name]
        except KeyError as exc:
            raise KeyError(f"Unknown special token name: {name}") from exc

    def encode_chat(self, messages: Sequence[dict[str, str]]) -> tuple[list[int], list[bool]]:
        """Encode role-tagged messages; return IDs and assistant-target loss mask."""
        ids = [self.special_id("bos")]
        loss_mask = [False]
        role_ids = {
            "system": self.special_id("system"),
            "user": self.special_id("user"),
            "assistant": self.special_id("assistant"),
        }
        for message in messages:
            role = str(message.get("role", ""))
            if role not in role_ids:
                raise ValueError(f"Unsupported chat role: {role}")
            content = str(message.get("content", ""))
            ids.append(role_ids[role])
            loss_mask.append(False)
            content_ids = self.encode(content)
            ids.extend(content_ids)
            loss_mask.extend([role == "assistant"] * len(content_ids))
            ids.append(self.special_id("eos"))
            loss_mask.append(role == "assistant")
        return ids, loss_mask

    def save(self, path: str | Path) -> None:
        payload = {
            "schema_version": SCHEMA_VERSION,
            "type": "zerochi-byte-bpe",
            "base_vocab_size": BASE_VOCAB_SIZE,
            "vocab_size": self.vocab_size,
            "special_tokens": SPECIAL_TOKENS,
            "merges": [list(pair) for pair in self.merges],
        }
        destination = Path(path)
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path) -> "ByteBPETokenizer":
        payload = json.loads(Path(path).read_text(encoding="utf-8"))
        if payload.get("schema_version") != SCHEMA_VERSION:
            raise ValueError("Unsupported tokenizer schema version")
        if payload.get("type") != "zerochi-byte-bpe":
            raise ValueError("Tokenizer file is not a Zerochi byte-BPE tokenizer")
        if payload.get("special_tokens") != SPECIAL_TOKENS:
            raise ValueError("Special token IDs do not match this implementation")
        tokenizer = cls(payload.get("merges", []))
        if tokenizer.vocab_size != int(payload.get("vocab_size", -1)):
            raise ValueError("Tokenizer vocabulary size is inconsistent")
        return tokenizer


def self_test() -> None:
    samples = [
        "こんにちは。ライメイの会話テストです。",
        "日本語、English、123、記号!? と絵文字🙂",
        "改行\nを含む文章も元に戻せます。",
        "ひらがな・カタカナ・漢字・𠮷野家",
    ]
    tokenizer = ByteBPETokenizer.train(samples * 4, vocab_size=384)
    for sample in samples:
        recovered = tokenizer.decode(tokenizer.encode(sample))
        if recovered != sample:
            raise AssertionError(f"Round-trip failed: {sample!r} -> {recovered!r}")
    print(f"Tokenizer self-test passed: vocab_size={tokenizer.vocab_size}, samples={len(samples)}")


if __name__ == "__main__":
    self_test()
