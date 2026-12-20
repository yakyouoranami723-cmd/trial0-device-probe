"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { parseCheckpoint, createDecoderFixture } = require("../checkpoint-format.js");
const { runCpuReference } = require("../decoder-forward.js");
const ByteBPETokenizer = require("../tokenizer.js").ByteBPETokenizer;

const packagePath = process.env.ZEROCHI_BRIDGE_PACKAGE || "/tmp/zerochi-bridge-smoke.zcwb";
const expectedPath = process.env.ZEROCHI_BRIDGE_EXPECTED || "/tmp/zerochi-bridge-smoke.json";

test("Python ZerochiGPT checkpoint imports and matches browser CPU logits", async () => {
  assert.ok(fs.existsSync(packagePath), "Python-generated package fixture is required");
  assert.ok(fs.existsSync(expectedPath), "Python reference logits fixture is required");
  const expected = JSON.parse(fs.readFileSync(expectedPath, "utf8"));
  const loaded = await parseCheckpoint(fs.readFileSync(packagePath));
  const fixture = createDecoderFixture(loaded, expected.token_ids);
  const tokenizer = ByteBPETokenizer.fromJSON(loaded.manifest.tokenizer);
  assert.deepEqual(tokenizer.encode("hi"), [104, 105]);
  assert.equal(tokenizer.decode([104, 105]), "hi");
  const result = runCpuReference(fixture);
  assert.equal(loaded.manifest.checkpoint.pretrained_weights, false);
  assert.equal(loaded.manifest.tied_weights["output_head.weight"], "token_embedding.weight");
  assert.equal(loaded.parameterCount, expected.parameter_count);
  assert.equal(fixture.config.layers, 2);
  assert.equal(fixture.config.width, 16);
  const expectedFlat = expected.logits.flat();
  assert.equal(result.logits.length, expectedFlat.length);
  let maxAbsoluteError = 0;
  for (let i = 0; i < expectedFlat.length; i++) {
    maxAbsoluteError = Math.max(maxAbsoluteError, Math.abs(result.logits[i] - expectedFlat[i]));
  }
  assert.ok(maxAbsoluteError < 0.0002, "Python/JS CPU logits max absolute error was " + maxAbsoluteError);
});

test("checkpoint parser rejects corrupted payload bytes", async () => {
  if (!fs.existsSync(packagePath)) return;
  const corrupted = Uint8Array.from(fs.readFileSync(packagePath));
  corrupted[corrupted.length - 1] ^= 0x01;
  await assert.rejects(() => parseCheckpoint(corrupted), /SHA-256 mismatch/);
});

test("checkpoint parser rejects an invalid package signature", async () => {
  await assert.rejects(() => parseCheckpoint(new Uint8Array(16)), /magic/);
});
