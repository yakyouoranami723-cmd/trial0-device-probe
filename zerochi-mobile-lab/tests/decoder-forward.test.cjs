"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  DEFAULT_CONFIG,
  assertConfig,
  createSyntheticFixture,
  runCpuReference,
  compareArrays
} = require("../decoder-forward.js");

test("default decoder diagnostic has two blocks and bounded mobile dimensions", () => {
  const config = assertConfig(DEFAULT_CONFIG);
  assert.equal(config.layers, 2);
  assert.equal(config.sequence, 16);
  assert.equal(config.width % config.heads, 0);
  assert.ok(config.vocab > 0 && config.vocab <= 8192);
});

test("synthetic fixture is deterministic and output head is tied to token embeddings", () => {
  const a = createSyntheticFixture();
  const b = createSyntheticFixture();
  assert.deepEqual(a.tokenIds, b.tokenIds);
  assert.deepEqual(a.tokenEmbedding, b.tokenEmbedding);
  assert.deepEqual(a.positionEmbedding, b.positionEmbedding);
  assert.equal(a.blocks.length, 2);
  assert.deepEqual(a.blocks[0].qkvWeight, b.blocks[0].qkvWeight);
});

test("CPU reference produces all stages and finite vocabulary logits", () => {
  const fixture = createSyntheticFixture();
  const result = runCpuReference(fixture);
  const expectedStages = 1 + fixture.config.layers * 10 + 2;
  assert.equal(Object.keys(result.stages).length, expectedStages);
  assert.equal(result.logits.length, fixture.config.sequence * fixture.config.vocab);
  assert.equal(result.nextTokenIds.length, fixture.config.sequence);
  for (const [name, values] of Object.entries(result.stages)) {
    for (const value of values) assert.ok(Number.isFinite(value), name + " contains a non-finite value");
  }
});

test("causal attention prevents future token changes from altering earlier logits", () => {
  const fixtureA = createSyntheticFixture({ sequence: 8, maxSequence: 16, width: 24, heads: 4, hidden: 48, vocab: 48, layers: 2 });
  const fixtureB = createSyntheticFixture({ sequence: 8, maxSequence: 16, width: 24, heads: 4, hidden: 48, vocab: 48, layers: 2 });
  fixtureB.tokenIds[7] = (fixtureB.tokenIds[7] + 13) % fixtureB.config.vocab;
  const a = runCpuReference(fixtureA);
  const b = runCpuReference(fixtureB);
  const prefixLength = 7 * fixtureA.config.vocab;
  assert.deepEqual(a.logits.slice(0, prefixLength), b.logits.slice(0, prefixLength));
});

test("comparison rejects NaN and shape mismatches", () => {
  assert.equal(compareArrays(new Float32Array([1, 2]), new Float32Array([1, 2]), 1e-6, 1e-6).passed, true);
  assert.equal(compareArrays(new Float32Array([1, NaN]), new Float32Array([1, 2]), 1e-6, 1e-6).passed, false);
  assert.equal(compareArrays(new Float32Array([1]), new Float32Array([1, 2]), 1e-6, 1e-6).passed, false);
});

test("invalid sequence, head dimensions, and unsafe scale are rejected", () => {
  assert.throws(() => assertConfig({ sequence: 65 }), /sequence exceeds maxSequence|safe test cap/);
  assert.throws(() => assertConfig({ width: 95, heads: 4 }), /divisible/);
  assert.throws(() => assertConfig({ layers: 9 }), /safe test cap/);
});
