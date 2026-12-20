"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ByteBPETokenizer,
  SPECIAL_TOKENS,
  BASE_VOCAB_SIZE
} = require("../tokenizer.js");

const samples = [
  "こんにちは。ライメイの試験です。",
  "漢字、ひらがな、カタカナ、English、123。",
  "絵文字🙂と改行\nも復元できる。",
  "GPU計算とCPUの結果を比較します。"
];

test("Japanese UTF-8 and multilingual byte-BPE round trip", () => {
  const tokenizer = ByteBPETokenizer.train(samples.concat(samples), { vocabSize: 384 });
  for (const sample of samples) {
    assert.equal(tokenizer.decode(tokenizer.encode(sample)), sample);
  }
  assert.ok(tokenizer.vocabSize >= BASE_VOCAB_SIZE);
  assert.ok(tokenizer.vocabSize <= 384);
});

test("training and merge order are deterministic", () => {
  const a = ByteBPETokenizer.train(samples.concat(samples), { vocabSize: 320 });
  const b = ByteBPETokenizer.train(samples.concat(samples), { vocabSize: 320 });
  assert.deepEqual(a.toJSON().merges, b.toJSON().merges);
});

test("manifest round trip preserves merge behavior", () => {
  const tokenizer = ByteBPETokenizer.train(samples.concat(samples), { vocabSize: 320 });
  const restored = ByteBPETokenizer.fromJSON(JSON.parse(JSON.stringify(tokenizer.toJSON())));
  for (const sample of samples) {
    assert.deepEqual(restored.encode(sample), tokenizer.encode(sample));
    assert.equal(restored.decode(restored.encode(sample)), sample);
  }
});

test("role-tagged chat masks only assistant content and assistant EOS", () => {
  const tokenizer = ByteBPETokenizer.train(samples, { vocabSize: 300 });
  const encoded = tokenizer.encodeChat([
    { role: "system", content: "日本語で返答する。" },
    { role: "user", content: "こんにちは。" },
    { role: "assistant", content: "こんにちは。今日は何を話そうか？" }
  ]);
  assert.equal(encoded.ids.length, encoded.lossMask.length);
  assert.equal(encoded.ids[0], tokenizer.specialId("bos"));
  const userIndex = encoded.ids.indexOf(tokenizer.specialId("user"));
  const assistantIndex = encoded.ids.indexOf(tokenizer.specialId("assistant"));
  assert.ok(userIndex >= 0 && assistantIndex > userIndex);
  for (let i = 0; i <= userIndex; i++) assert.equal(encoded.lossMask[i], false);
  for (let i = userIndex; i < assistantIndex; i++) assert.equal(encoded.lossMask[i], false);
  for (let i = assistantIndex + 1; i < encoded.lossMask.length; i++) assert.equal(encoded.lossMask[i], true);
  assert.equal(encoded.ids.at(-1), tokenizer.specialId("eos"));
});

test("special IDs are stable and unknown IDs are rejected", () => {
  const tokenizer = new ByteBPETokenizer();
  assert.equal(tokenizer.specialId("pad"), 256);
  assert.equal(tokenizer.specialId("bos"), 257);
  assert.equal(tokenizer.specialId("eos"), 258);
  assert.equal(tokenizer.specialId("system"), 259);
  assert.equal(tokenizer.specialId("user"), 260);
  assert.equal(tokenizer.specialId("assistant"), 261);
  assert.throws(() => tokenizer.decode([999999]), /Token ID out of range/);
  assert.throws(() => tokenizer.specialId("unknown"), /Unknown special token/);
});

test("incompatible manifests and invalid merge pairs are rejected", () => {
  const tokenizer = new ByteBPETokenizer();
  const bad = tokenizer.toJSON();
  bad.schema_version = 99;
  assert.throws(() => ByteBPETokenizer.fromJSON(bad), /incompatible tokenizer manifest/);
  assert.throws(() => new ByteBPETokenizer([[999, 1]]), /Invalid BPE merge pair/);
});

test("empty training corpus is rejected", () => {
  assert.throws(() => ByteBPETokenizer.train(["", ""]), /No non-empty UTF-8 training text/);
});

test("special control tokens are skipped during decode", () => {
  const tokenizer = new ByteBPETokenizer();
  assert.equal(tokenizer.decode([
    tokenizer.specialId("bos"),
    ...tokenizer.encode("猫"),
    tokenizer.specialId("eos")
  ]), "猫");
});
