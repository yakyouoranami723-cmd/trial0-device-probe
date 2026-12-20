from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from finetune import read_conversations


def prepared_record(split: str = "train") -> dict:
    return {
        "id": "test-conversation",
        "messages": [
            {"role": "user", "content": "会話の流れを覚えられる？"},
            {"role": "assistant", "content": "前の発言を文脈として使うように学習できるよ。"},
        ],
        "metadata": {
            "source": "original-test-fixture",
            "source_url": "https://example.invalid/source",
            "revision": "test-revision",
            "license": "CC0-1.0",
            "attribution": "Original test fixture",
            "rights_reviewed": True,
            "approved_for_training": True,
            "group_id": "root-1",
            "content_sha256": "test-hash",
            "split": split,
        },
    }


class FineTuneIntegrityTests(unittest.TestCase):
    def write_records(self, records):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path = Path(folder.name) / "records.jsonl"
        path.write_text(
            "".join(json.dumps(item, ensure_ascii=False) + "\n" for item in records),
            encoding="utf-8",
        )
        return path

    def test_accepts_provenance_reviewed_train_split(self):
        conversations = read_conversations(
            self.write_records([prepared_record("train")]),
            expected_split="train",
        )
        self.assertEqual(len(conversations), 1)
        self.assertEqual(conversations[0][0]["role"], "user")

    def test_rejects_untracked_training_data(self):
        record = prepared_record()
        record.pop("metadata")
        with self.assertRaisesRegex(ValueError, "provenance"):
            read_conversations(
                self.write_records([record]),
                expected_split="train",
            )

    def test_rejects_wrong_split_file(self):
        with self.assertRaisesRegex(ValueError, "expected"):
            read_conversations(
                self.write_records([prepared_record("test")]),
                expected_split="train",
            )

    def test_rejects_unapproved_record(self):
        record = prepared_record()
        record["metadata"]["approved_for_training"] = False
        with self.assertRaisesRegex(ValueError, "approved"):
            read_conversations(
                self.write_records([record]),
                expected_split="train",
            )


if __name__ == "__main__":
    unittest.main()
