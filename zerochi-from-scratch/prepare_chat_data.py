"""Prepare reviewed conversation JSONL for leakage-resistant SFT.

The script intentionally does not download datasets. The operator must identify
the source, revision, license, attribution, and explicitly approve the rights
review before producing training splits.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import unicodedata
from pathlib import Path
from typing import Any


def canonical_text(value: str) -> str:
    value = unicodedata.normalize("NFKC", value)
    return re.sub(r"\s+", " ", value).strip()


def conversation_fingerprint(messages: list[dict[str, str]]) -> str:
    normalized = [
        {"role": item["role"], "content": canonical_text(item["content"])}
        for item in messages
    ]
    payload = json.dumps(normalized, ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def validate_messages(messages: Any, line_number: int) -> list[dict[str, str]]:
    if not isinstance(messages, list) or not messages:
        raise ValueError(f"line {line_number}: messages must be a non-empty array")
    cleaned: list[dict[str, str]] = []
    seen_user = False
    seen_assistant = False
    for index, message in enumerate(messages):
        if not isinstance(message, dict):
            raise ValueError(f"line {line_number}: message {index} is not an object")
        role = message.get("role")
        content = message.get("content")
        if role not in ("system", "user", "assistant") or not isinstance(content, str):
            raise ValueError(f"line {line_number}: message {index} has invalid role/content")
        content = content.strip()
        if not content:
            raise ValueError(f"line {line_number}: message {index} is empty")
        if "\x00" in content:
            raise ValueError(f"line {line_number}: message {index} contains a NUL byte")
        if len(content) > 20000:
            raise ValueError(f"line {line_number}: message {index} exceeds 20,000 characters")
        if role == "system" and (index != 0 or any(item["role"] != "system" for item in cleaned)):
            raise ValueError(f"line {line_number}: system message must appear only at the start")
        seen_user = seen_user or role == "user"
        seen_assistant = seen_assistant or role == "assistant"
        cleaned.append({"role": role, "content": content})
    if not seen_user or not seen_assistant:
        raise ValueError(f"line {line_number}: conversation needs at least one user and assistant message")
    return cleaned


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    if not path.is_file():
        raise FileNotFoundError(f"Input JSONL not found: {path}")
    records: list[dict[str, Any]] = []
    for line_number, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not raw.strip():
            continue
        try:
            record = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise ValueError(f"line {line_number}: invalid JSON: {exc}") from exc
        if not isinstance(record, dict):
            raise ValueError(f"line {line_number}: record must be an object")
        messages = validate_messages(record.get("messages"), line_number)
        metadata = record.get("metadata")
        if not isinstance(metadata, dict):
            metadata = {}
        translation_failed = (
            record.get("ng_translation") in (1, "1", True)
            or metadata.get("ng_translation") in (1, "1", True)
        )
        if translation_failed:
            continue
        record_id = str(
            record.get("id")
            or record.get("conversation_id")
            or record.get("message_tree_id")
            or f"line-{line_number}"
        )
        group_id = str(
            record.get("group_id")
            or record.get("conversation_id")
            or record.get("message_tree_id")
            or record_id
        )
        records.append({"id": record_id, "group_id": group_id, "messages": messages})
    if not records:
        raise ValueError("No usable conversations were found after filtering")
    return records


def assign_group_splits(group_ids: list[str], seed: int) -> dict[str, str]:
    unique = sorted(set(group_ids))
    if len(unique) < 3:
        raise ValueError("At least 3 distinct conversation groups are required for train/validation/test")
    ranked = sorted(
        unique,
        key=lambda value: hashlib.sha256(f"{seed}:{value}".encode("utf-8")).hexdigest(),
    )
    test_count = max(1, int(len(ranked) * 0.1))
    validation_count = max(1, int(len(ranked) * 0.1))
    if test_count + validation_count >= len(ranked):
        raise ValueError("Not enough groups to create three non-empty splits")
    split_map: dict[str, str] = {}
    for group_id in ranked[:test_count]:
        split_map[group_id] = "test"
    for group_id in ranked[test_count:test_count + validation_count]:
        split_map[group_id] = "validation"
    for group_id in ranked[test_count + validation_count:]:
        split_map[group_id] = "train"
    return split_map


def prepare(
    records: list[dict[str, Any]],
    source: str,
    source_url: str,
    revision: str,
    license_name: str,
    attribution: str,
    seed: int,
) -> tuple[dict[str, list[dict[str, Any]]], dict[str, Any]]:
    if not all((source, source_url, revision, license_name, attribution)):
        raise ValueError("source, source_url, revision, license_name and attribution are mandatory")
    seen: set[str] = set()
    unique_records = []
    duplicates = 0
    for index, record in enumerate(records):
        messages = record.get("messages")
        if not isinstance(messages, list):
            raise ValueError(f"Record {index} has no messages array")
        digest = conversation_fingerprint(messages)
        if digest in seen:
            duplicates += 1
            continue
        seen.add(digest)
        record_id = str(
            record.get("id")
            or record.get("conversation_id")
            or record.get("message_tree_id")
            or f"record-{index}"
        )
        group_id = str(
            record.get("group_id")
            or record.get("conversation_id")
            or record.get("message_tree_id")
            or record_id
        )
        unique_records.append({
            **record,
            "id": record_id,
            "group_id": group_id,
            "messages": messages,
            "content_sha256": digest,
        })

    split_map = assign_group_splits([item["group_id"] for item in unique_records], seed)
    outputs: dict[str, list[dict[str, Any]]] = {
        "train": [], "validation": [], "test": []
    }
    for item in unique_records:
        split = split_map[item["group_id"]]
        outputs[split].append({
            "id": item["id"],
            "messages": item["messages"],
            "metadata": {
                "source": source,
                "source_url": source_url,
                "revision": revision,
                "license": license_name,
                "attribution": attribution,
                "rights_reviewed": True,
                "approved_for_training": True,
                "group_id": item["group_id"],
                "content_sha256": item["content_sha256"],
                "split": split,
            },
        })

    counts = {name: len(items) for name, items in outputs.items()}
    manifest = {
        "schema_version": 1,
        "source": source,
        "source_url": source_url,
        "revision": revision,
        "license": license_name,
        "attribution": attribution,
        "rights_reviewed": True,
        "approved_for_training": True,
        "split_seed": seed,
        "split_strategy": "stable hash ordering by conversation group; exact-content deduplication before split",
        "records_input_after_translation_filter": len(records),
        "records_after_deduplication": len(unique_records),
        "duplicates_removed": duplicates,
        "records_by_split": counts,
        "groups_by_split": {
            name: len({item["metadata"]["group_id"] for item in items})
            for name, items in outputs.items()
        },
    }
    return outputs, manifest


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate and split reviewed Zerochi conversation JSONL.")
    parser.add_argument("--input", required=True)
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--source", required=True)
    parser.add_argument("--source-url", required=True)
    parser.add_argument("--revision", required=True)
    parser.add_argument("--license", dest="license_name", required=True)
    parser.add_argument("--attribution", required=True)
    parser.add_argument("--rights-reviewed", action="store_true", required=True)
    parser.add_argument("--approved-for-training", action="store_true", required=True)
    parser.add_argument("--seed", type=int, default=20261220)
    args = parser.parse_args()

    records = read_jsonl(Path(args.input))
    outputs, manifest = prepare(
        records=records,
        source=args.source,
        source_url=args.source_url,
        revision=args.revision,
        license_name=args.license_name,
        attribution=args.attribution,
        seed=args.seed,
    )
    manifest["input_file"] = str(Path(args.input))
    manifest["input_file_sha256"] = hashlib.sha256(Path(args.input).read_bytes()).hexdigest()
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, items in outputs.items():
        destination = out_dir / f"{name}.jsonl"
        destination.write_text(
            "".join(json.dumps(item, ensure_ascii=False) + "\n" for item in items),
            encoding="utf-8",
        )
    (out_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(manifest, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
