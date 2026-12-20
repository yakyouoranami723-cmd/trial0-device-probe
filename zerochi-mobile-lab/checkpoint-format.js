(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ZerochiCheckpointFormat = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";
  const MAGIC = "ZCWB";
  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const SPECIAL_TOKENS = { pad: 256, bos: 257, eos: 258, system: 259, user: 260, assistant: 261 };

  function bytesOf(input) {
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    throw new TypeError("Checkpoint input must be an ArrayBuffer or typed-array view");
  }
  function canonicalize(value) {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (value && typeof value === "object") {
      const out = {};
      for (const key of Object.keys(value).sort()) out[key] = canonicalize(value[key]);
      return out;
    }
    return value;
  }
  function cryptoSubtle() {
    if (root && root.crypto && root.crypto.subtle) return root.crypto.subtle;
    if (typeof require === "function") {
      try { return require("node:crypto").webcrypto.subtle; } catch (_) {}
    }
    throw new Error("WebCrypto SHA-256 is unavailable");
  }
  async function sha256Hex(input) {
    const bytes = bytesOf(input);
    const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const digest = await cryptoSubtle().digest("SHA-256", copy);
    return Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, "0")).join("");
  }
  function equalShape(actual, expected, name) {
    if (!Array.isArray(actual) || actual.length !== expected.length ||
        actual.some((value, index) => value !== expected[index])) {
      throw new Error("Tensor shape mismatch for " + name + ": expected [" + expected.join(",") + "]");
    }
  }
  function expectedTensorShapes(c) {
    const v = c.vocab_size, b = c.block_size, d = c.n_embd, h = d * 4;
    const shapes = { "token_embedding.weight": [v, d], "position_embedding.weight": [b, d] };
    for (let i = 0; i < c.n_layer; i++) {
      const p = "blocks." + i + ".";
      shapes[p + "norm_attention.weight"] = [d];
      shapes[p + "norm_attention.bias"] = [d];
      shapes[p + "attention.qkv.weight"] = [d, 3 * d];
      shapes[p + "attention.qkv.bias"] = [3 * d];
      shapes[p + "attention.projection.weight"] = [d, d];
      shapes[p + "attention.projection.bias"] = [d];
      shapes[p + "norm_ffn.weight"] = [d];
      shapes[p + "norm_ffn.bias"] = [d];
      shapes[p + "feed_forward.layers.0.weight"] = [d, h];
      shapes[p + "feed_forward.layers.0.bias"] = [h];
      shapes[p + "feed_forward.layers.2.weight"] = [h, d];
      shapes[p + "feed_forward.layers.2.bias"] = [d];
    }
    shapes["final_norm.weight"] = [d];
    shapes["final_norm.bias"] = [d];
    return shapes;
  }
  function validateHeaderManifest(m) {
    if (!m || m.schema_version !== 1 || m.format !== "zerochi-webgpu-checkpoint") {
      throw new Error("Unsupported Zerochi checkpoint package schema");
    }
    if (m.dtype !== "float32" || m.endianness !== "little") throw new Error("Only little-endian float32 checkpoints are supported");
    const c = m.model_config;
    if (!c || !Number.isInteger(c.vocab_size) || c.vocab_size < 262 || c.vocab_size > 8192 ||
        !Number.isInteger(c.block_size) || c.block_size < 8 || c.block_size > 64 ||
        !Number.isInteger(c.n_layer) || c.n_layer < 1 || c.n_layer > 8 ||
        !Number.isInteger(c.n_head) || c.n_head < 1 ||
        !Number.isInteger(c.n_embd) || c.n_embd < 8 || c.n_embd > 512 || c.n_embd % c.n_head !== 0 ||
        !Number.isFinite(c.dropout) || c.dropout < 0 || c.dropout >= 1) {
      throw new Error("Invalid or unsupported model_config");
    }
    const st = m.tokenizer && m.tokenizer.special_tokens;
    if (!m.tokenizer || m.tokenizer.schema_version !== 1 ||
        m.tokenizer.type !== "zerochi-byte-bpe" || m.tokenizer.base_vocab_size !== 262 ||
        m.tokenizer.vocab_size !== c.vocab_size ||
        !st || Object.keys(SPECIAL_TOKENS).some(key => st[key] !== SPECIAL_TOKENS[key]) ||
        !Array.isArray(m.tokenizer.merges)) {
      throw new Error("Tokenizer manifest is incompatible with the model");
    }
    if (!m.tied_weights || m.tied_weights["output_head.weight"] !== "token_embedding.weight") {
      throw new Error("Tied output embedding contract is missing or incompatible");
    }
    const expected = expectedTensorShapes(c);
    const names = Object.keys(m.tensors || {}).sort();
    const expectedNames = Object.keys(expected).sort();
    if (names.length !== expectedNames.length || names.some((name, i) => name !== expectedNames[i])) {
      throw new Error("Tensor-name set does not match the ZerochiGPT architecture");
    }
    if (m.tensor_count !== expectedNames.length) throw new Error("tensor_count is inconsistent");
    for (const name of expectedNames) {
      const item = m.tensors[name];
      equalShape(item && item.shape, expected[name], name);
      const elements = expected[name].reduce((a, b) => a * b, 1);
      if (!Number.isSafeInteger(item.offset) || item.offset < 0 || item.offset % 4 !== 0 ||
          !Number.isSafeInteger(item.nbytes) || item.nbytes !== elements * 4 ||
          typeof item.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(item.sha256)) {
        throw new Error("Invalid tensor descriptor: " + name);
      }
    }
    if (!Number.isSafeInteger(m.payload_nbytes) || m.payload_nbytes <= 0 ||
        typeof m.payload_sha256 !== "string" || !/^[0-9a-f]{64}$/.test(m.payload_sha256) ||
        typeof m.tokenizer_sha256 !== "string" || !/^[0-9a-f]{64}$/.test(m.tokenizer_sha256)) {
      throw new Error("Invalid payload/tokenizer integrity metadata");
    }
    return expected;
  }
  async function parseCheckpoint(input) {
    const bytes = bytesOf(input);
    if (bytes.byteLength < 8) throw new Error("Checkpoint package is truncated");
    if (decoder.decode(bytes.subarray(0, 4)) !== MAGIC) throw new Error("Invalid Zerochi checkpoint magic");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const manifestLength = view.getUint32(4, true);
    const payloadStart = 8 + manifestLength;
    if (manifestLength < 2 || payloadStart > bytes.byteLength) throw new Error("Invalid checkpoint manifest length");
    let manifest;
    try { manifest = JSON.parse(decoder.decode(bytes.subarray(8, payloadStart))); }
    catch (error) { throw new Error("Checkpoint manifest JSON is invalid: " + String(error.message || error)); }
    const expected = validateHeaderManifest(manifest);
    const payload = bytes.subarray(payloadStart).slice();
    if (payload.byteLength !== manifest.payload_nbytes) throw new Error("Checkpoint payload length mismatch");
    if (await sha256Hex(payload) !== manifest.payload_sha256) throw new Error("Checkpoint payload SHA-256 mismatch");
    const canonicalTokenizer = encoder.encode(JSON.stringify(canonicalize(manifest.tokenizer)));
    if (await sha256Hex(canonicalTokenizer) !== manifest.tokenizer_sha256) throw new Error("Tokenizer manifest SHA-256 mismatch");
    const tensors = {};
    const ordered = Object.keys(expected).map(name => ({ name, ...manifest.tensors[name] })).sort((a, b) => a.offset - b.offset);
    let nextOffset = 0;
    for (const item of ordered) {
      if (item.offset !== nextOffset) throw new Error("Tensor payload has a gap or overlap at " + item.name);
      const raw = payload.subarray(item.offset, item.offset + item.nbytes);
      if (raw.byteLength !== item.nbytes || await sha256Hex(raw) !== item.sha256) throw new Error("Tensor SHA-256 mismatch: " + item.name);
      tensors[item.name] = new Float32Array(payload.buffer, payload.byteOffset + item.offset, item.nbytes / 4);
      nextOffset += item.nbytes;
    }
    if (nextOffset !== payload.byteLength) throw new Error("Unreferenced bytes remain in checkpoint payload");
    return { manifest, tensors, payload, packageBytes: bytes.byteLength, parameterCount: nextOffset / 4 };
  }
  function createDecoderFixture(loaded, tokenIds) {
    if (!loaded || !loaded.manifest || !loaded.tensors) throw new TypeError("Imported checkpoint is required");
    if (!Array.isArray(tokenIds) && !(tokenIds instanceof Uint32Array)) throw new TypeError("tokenIds must be an array");
    const c = loaded.manifest.model_config;
    if (!tokenIds.length || tokenIds.length > c.block_size) throw new RangeError("Prompt length must be within [1, block_size]");
    const ids = Uint32Array.from(tokenIds, Number);
    for (const id of ids) if (!Number.isInteger(id) || id < 0 || id >= c.vocab_size) throw new RangeError("Prompt token ID out of vocabulary range");
    const get = name => {
      const data = loaded.tensors[name];
      if (!(data instanceof Float32Array)) throw new Error("Imported tensor is missing: " + name);
      return data;
    };
    const blocks = [];
    for (let i = 0; i < c.n_layer; i++) {
      const p = "blocks." + i + ".";
      blocks.push({
        ln1Gamma: get(p + "norm_attention.weight"), ln1Beta: get(p + "norm_attention.bias"),
        qkvWeight: get(p + "attention.qkv.weight"), qkvBias: get(p + "attention.qkv.bias"),
        attentionWeight: get(p + "attention.projection.weight"), attentionBias: get(p + "attention.projection.bias"),
        ln2Gamma: get(p + "norm_ffn.weight"), ln2Beta: get(p + "norm_ffn.bias"),
        ffnUpWeight: get(p + "feed_forward.layers.0.weight"), ffnUpBias: get(p + "feed_forward.layers.0.bias"),
        ffnDownWeight: get(p + "feed_forward.layers.2.weight"), ffnDownBias: get(p + "feed_forward.layers.2.bias")
      });
    }
    return {
      config: { sequence: ids.length, width: c.n_embd, heads: c.n_head, hidden: c.n_embd * 4,
        vocab: c.vocab_size, layers: c.n_layer, maxSequence: c.block_size },
      tokenIds: ids,
      tokenEmbedding: get("token_embedding.weight"),
      positionEmbedding: get("position_embedding.weight"),
      blocks,
      finalGamma: get("final_norm.weight"),
      finalBeta: get("final_norm.bias")
    };
  }
  return { MAGIC, parseCheckpoint, createDecoderFixture, validateHeaderManifest, sha256Hex };
});
