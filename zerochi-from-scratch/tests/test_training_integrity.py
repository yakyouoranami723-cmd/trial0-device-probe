from __future__ import annotations

import unittest

from train import fingerprint_documents, split_documents


class TrainingSplitTests(unittest.TestCase):
    def test_split_is_deterministic_and_disjoint(self):
        documents = [f"document-{index}" for index in range(40)]
        train_a, val_a = split_documents(documents, seed=42, validation_ratio=0.2)
        train_b, val_b = split_documents(documents, seed=42, validation_ratio=0.2)
        self.assertEqual(train_a, train_b)
        self.assertEqual(val_a, val_b)
        self.assertFalse(set(train_a).intersection(val_a))
        self.assertEqual(set(train_a).union(val_a), set(documents))

    def test_very_small_corpus_keeps_a_held_out_document(self):
        train, validation = split_documents(["a", "b"], seed=1)
        self.assertEqual(len(train), 1)
        self.assertEqual(len(validation), 1)

    def test_fingerprint_changes_when_training_text_changes(self):
        self.assertEqual(fingerprint_documents(["a", "b"]), fingerprint_documents(["a", "b"]))
        self.assertNotEqual(fingerprint_documents(["a", "b"]), fingerprint_documents(["a", "c"]))

    def test_single_document_is_rejected(self):
        with self.assertRaises(ValueError):
            split_documents(["only one document"], seed=1)

    def test_invalid_validation_ratio_is_rejected(self):
        with self.assertRaises(ValueError):
            split_documents(["a", "b", "c"], seed=1, validation_ratio=0.5)


if __name__ == "__main__":
    unittest.main()
