"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const Base = require("../decoder-forward.js");
const KV = require("../kv-cache-decode.js");

function smallFixture() {
  const options = {
    sequence: 8,
    promptLength: 3,
    width: 24,
    heads: 4,
    hidden: 48,
    vocab: 48,
    layers: 2,
    maxSequence: 8,
    seed: 90210
  };
  const fixture = Base.createSyntheticFixture(options);
  return { options, fixture };
}

test("KV decoder dimensions respect phone-safe test caps", () => {
  const options = KV.assertOptions();
  assert.equal(options.layers, 2);
  assert.equal(options.promptLength, 6);
  assert.throws(() => KV.assertOptions({ promptLength: 12, sequence: 12 }), /shorter than sequence/);
  assert.throws(() => KV.assertOptions({ sequence: 33, maxSequence: 64 }), /safe test cap/);
  assert.throws(() => KV.assertOptions({ width: 95, heads: 4 }), /divisible/);
});

test("incremental CPU K/V cache logits match fresh full-prefix decoder at every position", () => {
  const { fixture } = smallFixture();
  const cached = KV.runCpuCachedReference(fixture);
  for (let position = 0; position < fixture.config.sequence; position++) {
    fixture.config.sequence = position + 1;
    const full = Base.runCpuReference(fixture);
    for (const [stage, actual] of Object.entries(cached.stageRows[position])) {
      const fullStage = full.stages[stage];
      const rowWidth = fullStage.length / fixture.config.sequence;
      const expectedStage = fullStage.slice(position * rowWidth, (position + 1) * rowWidth);
      const stageCheck = KV.compareArrays(actual, expectedStage, 1e-5, 1e-5);
      assert.equal(stageCheck.passed, true, "position " + position + " stage " + stage + ": " + JSON.stringify(stageCheck));
    }
    const expected = full.logits.slice(position * fixture.config.vocab, (position + 1) * fixture.config.vocab);
    const compared = KV.compareArrays(cached.logitsByPosition[position], expected, 1e-5, 1e-5);
    assert.equal(compared.passed, true, "position " + position + " logits: " + JSON.stringify(compared));
    assert.equal(cached.nextTokenIds[position], full.nextTokenIds[position]);
  }
});

test("K/V cache is independent per layer and preserves causal prefix invariance", () => {
  const { fixture } = smallFixture();
  const a = KV.runCpuCachedReference(fixture);
  fixture.tokenIds[7] = (fixture.tokenIds[7] + 17) % fixture.config.vocab;
  const b = KV.runCpuCachedReference(fixture);
  for (let position = 0; position < 7; position++) {
    assert.deepEqual(a.logitsByPosition[position], b.logitsByPosition[position]);
  }
  assert.equal(a.cache.length, fixture.config.layers);
  assert.equal(a.cache[0].keys.length, fixture.config.maxSequence * fixture.config.width);
});

test("greedy continuation IDs always stay within the vocabulary", () => {
  const { fixture } = smallFixture();
  const cached = KV.runCpuCachedReference(fixture);
  for (const id of cached.nextTokenIds) {
    assert.ok(Number.isInteger(id));
    assert.ok(id >= 0 && id < fixture.config.vocab);
  }
});

test("comparison rejects non-finite KV logits and mismatched lengths", () => {
  assert.equal(KV.compareArrays(new Float32Array([1, 2]), new Float32Array([1, 2]), 1e-5, 1e-5).passed, true);
  assert.equal(KV.compareArrays(new Float32Array([1, NaN]), new Float32Array([1, 2]), 1e-5, 1e-5).passed, false);
  assert.equal(KV.compareArrays(new Float32Array([1]), new Float32Array([1, 2]), 1e-5, 1e-5).passed, false);
});
