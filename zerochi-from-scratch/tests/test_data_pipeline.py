from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from prepare_chat_data import (
    assign_group_splits,
    conversation_fingerprint,
    prepare,
    read_jsonl,
)


def make_record(index: int) -> dict:
    return {
        "id": f"conversation-{index}",
        "conversation_id": f"root-{index}",
        "messages": [
            {"role": "user", "content": f"話題 {index} についてどう思う？"},
            {"role": "assistant", "content": f"観点を分けて考えよう。番号は {index} だよ。"},
            {"role": "user", "content": "もう少し詳しく説明して。"},
            {"role": "assistant", "content": "まず前提と具体例を確認しよう。"},
        ],
    }


class DataPipelineTests(unittest.TestCase):
    def test_split_is_deterministic_and_grouped(self):
        groups = [f"root-{index}" for index in range(30)]
        first = assign_group_splits(groups, 123)
        second = assign_group_splits(groups, 123)
        self.assertEqual(first, second)
        self.assertEqual(set(first.values()), {"train", "validation", "test"})

    def test_duplicate_conversations_are_removed_before_splitting(self):
        records = [make_record(index) for index in range(30)]
        duplicate = dict(records[0])
        duplicate["id"] = "duplicate-id"
        records.append(duplicate)
        outputs, manifest = prepare(
            records,
            source="original-test",
            source_url="https://example.invalid/dataset",
            revision="test-revision",
            license_name="CC0-1.0",
            attribution="Original test fixture",
            seed=5,
        )
        self.assertEqual(manifest["duplicates_removed"], 1)
        self.assertEqual(sum(len(items) for items in outputs.values()), 30)
        hashes = [
            item["metadata"]["content_sha256"]
            for split in outputs.values()
            for item in split
        ]
        self.assertEqual(len(hashes), len(set(hashes)))

    def test_groups_never_cross_splits(self):
        records = [make_record(index) for index in range(30)]
        sibling = make_record(100)
        sibling["id"] = "root-0-alternative-leaf"
        sibling["group_id"] = "root-0"
        records.append(sibling)
        outputs, _ = prepare(
            records,
            source="original-test",
            source_url="https://example.invalid/dataset",
            revision="test-revision",
            license_name="CC0-1.0",
            attribution="Original test fixture",
            seed=9,
        )
        group_splits = {}
        for split, items in outputs.items():
            for item in items:
                group = item["metadata"]["group_id"]
                if group in group_splits:
                    self.assertEqual(group_splits[group], split)
                else:
                    group_splits[group] = split
        self.assertEqual(len(group_splits), 30)
        self.assertEqual(
            sum(1 for split, items in outputs.items() for item in items if item["metadata"]["group_id"] == "root-0"),
            2,
        )

    def test_invalid_or_empty_messages_are_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "bad.jsonl"
            path.write_text('{"messages":[]}\n', encoding="utf-8")
            with self.assertRaises(ValueError):
                read_jsonl(path)

    def test_fingerprint_normalizes_whitespace_but_keeps_roles(self):
        left = [{"role": "user", "content": "これは   試験"}]
        right = [{"role": "user", "content": "これは 試験"}]
        self.assertEqual(conversation_fingerprint(left), conversation_fingerprint(right))
        self.assertNotEqual(
            conversation_fingerprint(left),
            conversation_fingerprint([{"role": "assistant", "content": "これは 試験"}]),
        )


if __name__ == "__main__":
    unittest.main()
