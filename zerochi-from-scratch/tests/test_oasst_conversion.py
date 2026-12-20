from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from prepare_oasst1_ja import convert_rows, read_rows


def row(message_id, parent_id, role, text, tree="tree-1", ng=0):
    return {
        "message_id": message_id,
        "parent_id": parent_id,
        "role": role,
        "text_ja": text,
        "text": text,
        "message_tree_id": tree,
        "ng_translation": ng,
    }


class OASSTConversionTests(unittest.TestCase):
    def test_reconstructs_branch_paths_and_keeps_shared_tree_id(self):
        rows = [
            row("root", None, "prompter", "今日は何を話そう？"),
            row("answer-a", "root", "assistant", "最近、読書をしているよ。"),
            row("answer-b", "root", "assistant", "散歩の話をしようか。"),
            row("followup", "answer-a", "prompter", "どんな本？"),
            row("last", "followup", "assistant", "科学の本だよ。"),
        ]
        conversations, stats = convert_rows(rows)
        self.assertEqual(len(conversations), 2)
        self.assertEqual({item["group_id"] for item in conversations}, {"tree-1"})
        paths = {item["id"]: item["messages"] for item in conversations}
        self.assertEqual(len(paths["tree-1:answer-b"]), 2)
        self.assertEqual(len(paths["tree-1:last"]), 4)
        self.assertEqual(stats["paths_emitted"], 2)

    def test_failed_translation_prunes_its_branch(self):
        rows = [
            row("root", None, "prompter", "こんにちは。"),
            row("bad", "root", "assistant", "untranslated", ng=1),
            row("descendant", "bad", "prompter", "続きの質問"),
            row("good", "root", "assistant", "こんにちは。"),
        ]
        conversations, stats = convert_rows(rows)
        self.assertEqual(len(conversations), 1)
        self.assertEqual(conversations[0]["id"], "tree-1:good")
        self.assertEqual(stats["rows_failed_translation"], 1)
        self.assertEqual(stats["orphan_rows"], 1)

    def test_maps_prompter_to_user_and_never_falls_back_to_source_language(self):
        item = row("root", None, "prompter", "仮")
        item["text_ja"] = ""
        item["text"] = "English source text"
        rows = [item, row("reply", "root", "assistant", "返答")]
        conversations, stats = convert_rows(rows)
        self.assertEqual(conversations, [])
        self.assertEqual(stats["rows_invalid_or_empty"], 1)

    def test_json_array_and_jsonl_loading(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "rows.json"
            source = [row("root", None, "prompter", "こんにちは。")]
            path.write_text(json.dumps(source, ensure_ascii=False), encoding="utf-8")
            self.assertEqual(len(read_rows(path)), 1)

            path.write_text(
                json.dumps(source[0], ensure_ascii=False) + "\n",
                encoding="utf-8",
            )
            self.assertEqual(len(read_rows(path)), 1)

    def test_does_not_emit_paths_ending_on_unanswered_user_turn(self):
        rows = [
            row("root", None, "prompter", "質問"),
            row("answer", "root", "assistant", "返答"),
            row("new-question", "answer", "prompter", "続きの質問"),
        ]
        conversations, _ = convert_rows(rows)
        self.assertEqual(conversations, [])

    def test_failed_translation_branch_does_not_leak_into_training(self):
        rows = [
            row("root", None, "prompter", "質問"),
            row("bad", "root", "assistant", "not Japanese", ng=1),
            row("good", "root", "assistant", "正しい日本語の返答"),
        ]
        conversations, stats = convert_rows(rows)
        self.assertEqual(len(conversations), 1)
        self.assertNotIn("not Japanese", str(conversations[0]["messages"]))
        self.assertEqual(stats["rows_failed_translation"], 1)

    def test_does_not_emit_only_user_or_only_assistant_paths(self):
        rows = [
            row("root", None, "prompter", "質問"),
            row("bad-role", "root", "tool", "unsupported"),
        ]
        conversations, stats = convert_rows(rows)
        self.assertEqual(conversations, [])
        self.assertEqual(stats["rows_unsupported_role"], 1)


if __name__ == "__main__":
    unittest.main()
