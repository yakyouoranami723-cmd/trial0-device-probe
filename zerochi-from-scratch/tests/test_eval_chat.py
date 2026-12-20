from __future__ import annotations

import unittest

from eval_chat import make_generation_prompt
from tokenizer import ByteBPETokenizer


class FakeTokenizer:
    def __init__(self):
        self.special = {
            "bos": 257,
            "eos": 258,
            "system": 259,
            "user": 260,
            "assistant": 261,
        }

    def special_id(self, name):
        return self.special[name]

    def encode(self, text):
        return [10 + ord(char) % 200 for char in text]


class EvaluationPromptTests(unittest.TestCase):
    def test_uses_full_history_before_reference_and_appends_assistant_marker(self):
        messages = [
            {"role": "user", "content": "こんにちは"},
            {"role": "assistant", "content": "こんにちは。"},
            {"role": "user", "content": "君の調子はどう？"},
            {"role": "assistant", "content": "今の実行状態は正常だよ。"},
        ]
        tokenizer = FakeTokenizer()
        prompt, reference = make_generation_prompt(
            messages,
            tokenizer,
            block_size=128,
            system_prompt="日本語で自然に会話する。",
        )
        self.assertEqual(reference, "今の実行状態は正常だよ。")
        self.assertEqual(prompt[0], tokenizer.special_id("bos"))
        self.assertEqual(prompt[-1], tokenizer.special_id("assistant"))
        self.assertIn(tokenizer.special_id("user"), prompt)
        self.assertIn(tokenizer.special_id("assistant"), prompt)

    def test_truncates_to_context_window(self):
        messages = [
            {"role": "user", "content": "長い前の発言。" * 30},
            {"role": "assistant", "content": "長い返答。" * 30},
            {"role": "user", "content": "直近の質問"},
            {"role": "assistant", "content": "参照回答"},
        ]
        prompt, _ = make_generation_prompt(
            messages,
            FakeTokenizer(),
            block_size=24,
            system_prompt="system",
        )
        self.assertEqual(len(prompt), 24)
        self.assertEqual(prompt[-1], 261)

    def test_requires_assistant_reference_answer(self):
        with self.assertRaises(ValueError):
            make_generation_prompt(
                [{"role": "user", "content": "こんにちは"}],
                FakeTokenizer(),
                block_size=16,
                system_prompt="system",
            )


if __name__ == "__main__":
    unittest.main()
