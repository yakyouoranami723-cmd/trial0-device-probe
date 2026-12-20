"""Convert kunishou/oasst1-89k-ja message rows into chat-path JSONL.

This reads a local dataset file supplied by the operator. It does not download
data, decide licensing, or write any corpus to model weights.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from collections import defaultdict
from pathlib import Path
from typing import Any


def is_failed_translation(value: Any) -> bool:
    return value is True or value == 1 or value == "1"


def is_root_parent(value: Any) -> bool:
    return value is None or str(value).strip().lower() in ("", "none", "null", "nan")


def read_rows(path: Path) -> list[dict[str, Any]]:
    if not path.is_file():
        raise FileNotFoundError(f"Dataset file not found: {path}")
    raw = path.read_text(encoding="utf-8")
    if not raw.strip():
        raise ValueError("Dataset file is empty")
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            rows = parsed
        elif isinstance(parsed, dict):
            # Support wrapped exports, a single JSON message row, and JSONL.
            rows = parsed.get("data") or parsed.get("messages")
            if isinstance(rows, list):
                pass
            elif "message_id" in parsed:
                rows = [parsed]
            else:
                raise ValueError("JSON object must contain a data/messages array or a message_id row")
        else:
            raise ValueError("Expected a JSON array/object or JSONL")
    except json.JSONDecodeError:
        rows = []
        for line_number, line in enumerate(raw.splitlines(), 1):
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSONL on line {line_number}: {exc}") from exc
            if not isinstance(row, dict):
                raise ValueError(f"JSONL line {line_number} must be an object")
            rows.append(row)
    if not isinstance(rows, list) or not rows:
        raise ValueError("No message rows found")
    if any(not isinstance(row, dict) for row in rows):
        raise ValueError("Every message row must be a JSON object")
    return rows


def convert_rows(
    rows: list[dict[str, Any]],
    max_messages_per_path: int = 48,
    max_paths_per_tree: int = 48,
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    if max_messages_per_path < 2 or max_paths_per_tree < 1:
        raise ValueError("Path limits are too small")

    nodes_by_tree: dict[str, dict[str, dict[str, Any]]] = defaultdict(dict)
    stats = {
        "rows_total": len(rows),
        "rows_failed_translation": 0,
        "rows_invalid_or_empty": 0,
        "rows_unsupported_role": 0,
        "rows_duplicate_id": 0,
        "trees": 0,
        "orphan_rows": 0,
        "cycles_detected": 0,
        "paths_truncated": 0,
        "paths_emitted": 0,
    }

    for index, row in enumerate(rows):
        message_id = str(row.get("message_id") or "").strip()
        tree_id = str(row.get("message_tree_id") or "").strip()
        role_raw = str(row.get("role") or "").strip().lower()
        role_map = {"prompter": "user", "user": "user", "assistant": "assistant"}
        role = role_map.get(role_raw)
        # Never fall back to the source-language text field: it may be English
        # or another language. This converter is specifically for Japanese text.
        content = row.get("text_ja")
        if is_failed_translation(row.get("ng_translation")):
            stats["rows_failed_translation"] += 1
            continue
        if not message_id or not tree_id or not isinstance(content, str) or not content.strip():
            stats["rows_invalid_or_empty"] += 1
            continue
        if role is None:
            stats["rows_unsupported_role"] += 1
            continue
        if message_id in nodes_by_tree[tree_id]:
            stats["rows_duplicate_id"] += 1
            continue
        nodes_by_tree[tree_id][message_id] = {
            "id": message_id,
            "parent": str(row.get("parent_id") or "").strip(),
            "role": role,
            "content": content.strip(),
            "index": index,
        }

    output: list[dict[str, Any]] = []
    stats["trees"] = len(nodes_by_tree)

    for tree_id, nodes in nodes_by_tree.items():
        children: dict[str, list[str]] = defaultdict(list)
        roots = []
        for message_id, node in nodes.items():
            parent = node["parent"]
            if is_root_parent(parent):
                roots.append(message_id)
            elif parent in nodes:
                children[parent].append(message_id)
            else:
                stats["orphan_rows"] += 1

        for child_ids in children.values():
            child_ids.sort(key=lambda key: nodes[key]["index"])
        roots.sort(key=lambda key: nodes[key]["index"])

        emitted_for_tree = 0

        def walk(
            message_id: str,
            path: list[dict[str, str]],
            active: set[str],
        ) -> None:
            nonlocal emitted_for_tree
            if emitted_for_tree >= max_paths_per_tree:
                stats["paths_truncated"] += 1
                return
            if message_id in active:
                stats["cycles_detected"] += 1
                return
            node = nodes[message_id]
            next_path = path + [{"role": node["role"], "content": node["content"]}]
            next_active = set(active)
            next_active.add(message_id)
            child_ids = children.get(message_id, [])

            if len(next_path) >= max_messages_per_path:
                stats["paths_truncated"] += 1
                child_ids = []

            if not child_ids:
                if (
                    next_path[-1]["role"] == "assistant"
                    and any(item["role"] == "user" for item in next_path)
                    and any(item["role"] == "assistant" for item in next_path)
                ):
                    output.append({
                        "id": f"{tree_id}:{message_id}",
                        "group_id": tree_id,
                        "messages": next_path,
                    })
                    emitted_for_tree += 1
                    stats["paths_emitted"] += 1
                return

            for child_id in child_ids:
                walk(child_id, next_path, next_active)

        for root_id in roots:
            walk(root_id, [], set())
            if emitted_for_tree >= max_paths_per_tree:
                break

    return output, stats


def main() -> None:
    parser = argparse.ArgumentParser(description="Convert OpenAssistant Japanese message trees to chat JSONL.")
    parser.add_argument("--input", required=True, help="Local oasst1_89k_ja_*.json file")
    parser.add_argument("--output", required=True, help="Destination JSONL file")
    parser.add_argument("--max-messages-per-path", type=int, default=48)
    parser.add_argument("--max-paths-per-tree", type=int, default=48)
    args = parser.parse_args()

    input_path = Path(args.input)
    rows = read_rows(input_path)
    conversations, stats = convert_rows(
        rows,
        max_messages_per_path=args.max_messages_per_path,
        max_paths_per_tree=args.max_paths_per_tree,
    )
    if not conversations:
        raise ValueError("No complete user/assistant paths were reconstructed")
    destination = Path(args.output)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(
        "".join(json.dumps(item, ensure_ascii=False) + "\n" for item in conversations),
        encoding="utf-8",
    )
    stats["conversations_written"] = len(conversations)
    stats["input_file_sha256"] = hashlib.sha256(input_path.read_bytes()).hexdigest()
    stats["input_file"] = str(input_path)
    stats["output_file"] = str(destination)
    print(json.dumps(stats, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
