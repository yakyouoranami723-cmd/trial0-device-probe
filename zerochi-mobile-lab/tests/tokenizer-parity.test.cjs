"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { ByteBPETokenizer } = require("../tokenizer.js");

const samples = [
  "こんにちは。今日は何を話そうか？",
  "私はゼロちの製作者です。今の君の状態を教えて。",
  "ライメイの知識を正確に整理して、必要な時だけ検索しよう。",
  "GPUの計算結果とCPUの参照値が一致するか検証します。",
  "日本語、English、123、記号!? と絵文字🙂",
  "訂正を受け取ったら、前の解釈を更新してから返答する。"
];

test("browser tokenizer matches Python tokenizer merges and token IDs exactly", () => {
  const pythonScript = [
    "import json, sys",
    "from tokenizer import ByteBPETokenizer",
    "payload = json.load(sys.stdin)",
    "tokenizer = ByteBPETokenizer.train(payload['samples'], vocab_size=384, min_pair_frequency=2, max_training_bytes=10000)",
    "encoded = [tokenizer.encode(text) for text in payload['samples']]",
    "print(json.dumps({'vocab_size': tokenizer.vocab_size, 'merges': tokenizer.merges, 'encoded': encoded}, ensure_ascii=False))"
  ].join("\n");

  const python = spawnSync(
    process.env.PYTHON_EXECUTABLE || "python",
    ["-c", pythonScript],
    {
      cwd: path.resolve(__dirname, "../../zerochi-from-scratch"),
      input: JSON.stringify({ samples }),
      encoding: "utf8",
      maxBuffer: 4 * 1024 * 1024
    }
  );

  assert.equal(python.error, undefined, python.error && python.error.message);
  assert.equal(python.status, 0, python.stderr || "Python tokenizer process failed");
  const reference = JSON.parse(python.stdout);

  const browserTokenizer = ByteBPETokenizer.train(samples, {
    vocabSize: 384,
    minPairFrequency: 2,
    maxTrainingBytes: 10000
  });

  assert.equal(browserTokenizer.vocabSize, reference.vocab_size);
  assert.deepEqual(browserTokenizer.toJSON().merges, reference.merges);
  const browserEncoded = samples.map(text => browserTokenizer.encode(text));
  assert.deepEqual(browserEncoded, reference.encoded);
  for (let i = 0; i < samples.length; i++) {
    assert.equal(browserTokenizer.decode(browserEncoded[i]), samples[i]);
  }
});
