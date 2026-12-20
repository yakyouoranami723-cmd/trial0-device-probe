/* Zerochi byte-level BPE tokenizer for browser runtime experiments.
 * Port of zerochi-from-scratch/tokenizer.py; no pretrained vocabulary.
 */
"use strict";

(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.ZerochiByteBPETokenizer = api.ByteBPETokenizer;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SPECIAL_TOKENS = Object.freeze({
    pad: 256, bos: 257, eos: 258, system: 259, user: 260, assistant: 261
  });
  const BASE_VOCAB_SIZE = 262;
  const SCHEMA_VERSION = 1;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder("utf-8", { fatal: false });

  function mergePair(sequence, pair, newId) {
    const out = [];
    let i = 0;
    while (i < sequence.length) {
      if (i + 1 < sequence.length && sequence[i] === pair[0] && sequence[i + 1] === pair[1]) {
        out.push(newId);
        i += 2;
      } else {
        out.push(sequence[i]);
        i += 1;
      }
    }
    return out;
  }

  function comparePair(a, b) {
    return a[0] - b[0] || a[1] - b[1];
  }

  class ByteBPETokenizer {
    constructor(merges) {
      this.merges = (merges || []).map(pair => [Number(pair[0]), Number(pair[1])]);
      this.mergeToId = new Map();
      this.pieces = Array.from({ length: 256 }, (_, value) => Uint8Array.of(value));
      for (let i = 0; i < 6; i++) this.pieces.push(new Uint8Array(0));
      for (let i = 0; i < this.merges.length; i++) {
        const pair = this.merges[i];
        if (!Number.isInteger(pair[0]) || !Number.isInteger(pair[1]) ||
            pair[0] < 0 || pair[1] < 0 ||
            pair[0] >= this.pieces.length || pair[1] >= this.pieces.length) {
          throw new RangeError("Invalid BPE merge pair at index " + i);
        }
        const id = BASE_VOCAB_SIZE + i;
        this.mergeToId.set(pair[0] + ":" + pair[1], id);
        const left = this.pieces[pair[0]];
        const right = this.pieces[pair[1]];
        const merged = new Uint8Array(left.length + right.length);
        merged.set(left, 0);
        merged.set(right, left.length);
        this.pieces.push(merged);
      }
    }

    static train(texts, options) {
      const config = options || {};
      const vocabSize = Number.isInteger(config.vocabSize) ? config.vocabSize : 512;
      const minPairFrequency = Number.isInteger(config.minPairFrequency) ? config.minPairFrequency : 2;
      const maxTrainingBytes = config.maxTrainingBytes === undefined ? 500000 : config.maxTrainingBytes;
      if (vocabSize < BASE_VOCAB_SIZE) throw new RangeError("vocabSize must be >= 262");
      if (minPairFrequency < 2) throw new RangeError("minPairFrequency must be >= 2");
      if (maxTrainingBytes !== null && (!Number.isInteger(maxTrainingBytes) || maxTrainingBytes < 1)) {
        throw new RangeError("maxTrainingBytes must be a positive integer or null");
      }

      const sequences = [];
      let usedBytes = 0;
      for (const text of texts || []) {
        let raw = encoder.encode(String(text));
        if (maxTrainingBytes !== null) {
          const remaining = maxTrainingBytes - usedBytes;
          if (remaining <= 0) break;
          if (raw.length > remaining) raw = raw.slice(0, remaining);
        }
        if (raw.length) {
          sequences.push(Array.from(raw));
          usedBytes += raw.length;
        }
      }
      if (!sequences.length) throw new Error("No non-empty UTF-8 training text was supplied");

      const merges = [];
      const targetMerges = vocabSize - BASE_VOCAB_SIZE;
      while (merges.length < targetMerges) {
        const counts = new Map();
        for (const sequence of sequences) {
          for (let i = 0; i + 1 < sequence.length; i++) {
            const left = sequence[i];
            const right = sequence[i + 1];
            const key = left + ":" + right;
            const found = counts.get(key);
            if (found) found.frequency += 1;
            else counts.set(key, { pair: [left, right], frequency: 1 });
          }
        }
        let best = null;
        for (const item of counts.values()) {
          if (!best || item.frequency > best.frequency ||
              (item.frequency === best.frequency && comparePair(item.pair, best.pair) < 0)) {
            best = item;
          }
        }
        if (!best || best.frequency < minPairFrequency) break;
        const newId = BASE_VOCAB_SIZE + merges.length;
        const nextSequences = sequences.map(sequence => mergePair(sequence, best.pair, newId));
        let changed = false;
        for (let i = 0; i < sequences.length; i++) {
          if (nextSequences[i].length !== sequences[i].length) { changed = true; break; }
        }
        if (!changed) break;
        merges.push(best.pair);
        for (let i = 0; i < sequences.length; i++) sequences[i] = nextSequences[i];
      }
      return new ByteBPETokenizer(merges);
    }

    get vocabSize() {
      return BASE_VOCAB_SIZE + this.merges.length;
    }

    encode(text) {
      let sequence = Array.from(encoder.encode(String(text)));
      while (sequence.length > 1) {
        let bestRank = Infinity;
        let bestPair = null;
        for (let i = 0; i + 1 < sequence.length; i++) {
          const id = this.mergeToId.get(sequence[i] + ":" + sequence[i + 1]);
          if (id !== undefined && id < bestRank) {
            bestRank = id;
            bestPair = [sequence[i], sequence[i + 1]];
          }
        }
        if (!bestPair) break;
        sequence = mergePair(sequence, bestPair, bestRank);
      }
      return sequence;
    }

    decode(tokenIds) {
      const chunks = [];
      let total = 0;
      for (const raw of tokenIds || []) {
        const id = Number(raw);
        if (Number.isInteger(id) && id >= 0 && id < 256) {
          const bytes = this.pieces[id];
          chunks.push(bytes);
          total += bytes.length;
        } else if (Number.isInteger(id) && id >= BASE_VOCAB_SIZE && id < this.pieces.length) {
          const bytes = this.pieces[id];
          chunks.push(bytes);
          total += bytes.length;
        } else if (Object.values(SPECIAL_TOKENS).includes(id)) {
          continue;
        } else {
          throw new RangeError("Token ID out of range: " + id);
        }
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.length;
      }
      return decoder.decode(merged);
    }

    specialId(name) {
      if (!Object.prototype.hasOwnProperty.call(SPECIAL_TOKENS, name)) {
        throw new Error("Unknown special token name: " + name);
      }
      return SPECIAL_TOKENS[name];
    }

    encodeChat(messages) {
      const ids = [this.specialId("bos")];
      const lossMask = [false];
      const roleIds = {
        system: this.specialId("system"),
        user: this.specialId("user"),
        assistant: this.specialId("assistant")
      };
      for (const message of messages || []) {
        const role = String(message && message.role || "");
        if (!Object.prototype.hasOwnProperty.call(roleIds, role)) {
          throw new Error("Unsupported chat role: " + role);
        }
        const content = String(message && message.content || "");
        ids.push(roleIds[role]);
        lossMask.push(false);
        const body = this.encode(content);
        for (const id of body) {
          ids.push(id);
          lossMask.push(role === "assistant");
        }
        ids.push(this.specialId("eos"));
        lossMask.push(role === "assistant");
      }
      return { ids, lossMask };
    }

    toJSON() {
      return {
        schema_version: SCHEMA_VERSION,
        type: "zerochi-byte-bpe",
        base_vocab_size: BASE_VOCAB_SIZE,
        vocab_size: this.vocabSize,
        special_tokens: { ...SPECIAL_TOKENS },
        merges: this.merges.map(pair => pair.slice())
      };
    }

    static fromJSON(payload) {
      const specials = payload && payload.special_tokens;
      const specialKeys = Object.keys(SPECIAL_TOKENS);
      if (!payload || payload.schema_version !== SCHEMA_VERSION ||
          payload.type !== "zerochi-byte-bpe" ||
          payload.base_vocab_size !== BASE_VOCAB_SIZE ||
          !specials || Object.keys(specials).length !== specialKeys.length ||
          specialKeys.some(key => specials[key] !== SPECIAL_TOKENS[key])) {
        throw new Error("Unsupported or incompatible tokenizer manifest");
      }
      const tokenizer = new ByteBPETokenizer(payload.merges || []);
      if (tokenizer.vocabSize !== Number(payload.vocab_size)) {
        throw new Error("Tokenizer vocabulary size is inconsistent");
      }
      return tokenizer;
    }
  }

  return { ByteBPETokenizer, SPECIAL_TOKENS, BASE_VOCAB_SIZE };
});
