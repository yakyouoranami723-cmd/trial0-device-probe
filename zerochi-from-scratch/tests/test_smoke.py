from __future__ import annotations

import unittest

import torch

from model import ModelConfig, ZerochiGPT
from tokenizer import ByteBPETokenizer
from finetune import make_windows


class TokenizerTests(unittest.TestCase):
    def test_japanese_utf8_round_trip(self):
        examples = [
            "こんにちは。ライメイの試験です。",
            "漢字、ひらがな、カタカナ、English、123。",
            "絵文字🙂と改行\nも復元できる。",
        ]
        tokenizer = ByteBPETokenizer.train(examples * 3, vocab_size=320)
        for sample in examples:
            with self.subTest(sample=sample):
                self.assertEqual(tokenizer.decode(tokenizer.encode(sample)), sample)

    def test_special_token_ids_are_reserved(self):
        tokenizer = ByteBPETokenizer()
        self.assertEqual(tokenizer.special_id("bos"), 257)
        self.assertEqual(tokenizer.special_id("assistant"), 261)

    def test_sft_windows_keep_matching_shapes_and_assistant_targets(self):
        tokenizer = ByteBPETokenizer.train(["こんにちは。今日は何を話そうか？"], vocab_size=300)
        messages = [
            {"role": "system", "content": "日本語で返事をしてください。"},
            {"role": "user", "content": "こんにちは。"},
            {"role": "assistant", "content": "こんにちは。今日は何を話そうか？"},
        ]
        windows = make_windows([messages], tokenizer, block_size=16)
        self.assertTrue(windows)
        self.assertTrue(all(len(x) == 16 and len(y) == 16 for x, y in windows))
        self.assertTrue(any(any(target != -100 for target in y) for _, y in windows))


class ModelTests(unittest.TestCase):
    def test_forward_loss_and_backward(self):
        config = ModelConfig(
            vocab_size=300,
            block_size=16,
            n_layer=1,
            n_head=2,
            n_embd=16,
            dropout=0.0,
        )
        model = ZerochiGPT(config)
        inputs = torch.randint(0, config.vocab_size, (2, 8))
        targets = torch.randint(0, config.vocab_size, (2, 8))
        logits, loss = model(inputs, targets)
        self.assertEqual(tuple(logits.shape), (2, 8, config.vocab_size))
        self.assertIsNotNone(loss)
        self.assertTrue(torch.isfinite(loss).item())
        loss.backward()
        self.assertIsNotNone(model.token_embedding.weight.grad)

    def test_generate_shape(self):
        config = ModelConfig(
            vocab_size=300,
            block_size=16,
            n_layer=1,
            n_head=2,
            n_embd=16,
            dropout=0.0,
        )
        model = ZerochiGPT(config)
        inputs = torch.tensor([[257, 72, 101]], dtype=torch.long)
        output = model.generate(inputs, max_new_tokens=3, temperature=0, eos_id=None)
        self.assertEqual(tuple(output.shape), (1, 6))


if __name__ == "__main__":
    unittest.main()
