/* Zerochi Mobile Micro-LM worker
 * Pure JavaScript, from-random-initialization character-level MLP LM.
 * This is a mobile feasibility prototype, not a general conversational model.
 */
"use strict";

const SPECIAL = Object.freeze({ PAD: 0, UNK: 1, BOS: 2 });
const CONTEXT = 16;
const EMBED = 12;
const HIDDEN = 48;
const DEFAULT_STEPS = 400;
const CHECKPOINT_EVERY = 25;

let model = null;
let paused = false;
let stopRequested = false;
let trainingData = null;

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createVocab(lines) {
  const chars = new Set();
  for (const line of lines) for (const char of Array.from(line)) chars.add(char);
  if (chars.size > 512) throw new Error("文字種が512を超えました。初回試験では学習文を短くしてください。");
  const sorted = Array.from(chars).sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
  return ["<PAD>", "<UNK>", "<BOS>", ...sorted];
}

function encodeText(text, tokenToId) {
  return Array.from(text, char => tokenToId.get(char) ?? SPECIAL.UNK);
}

function makeExamples(lines, tokenToId) {
  const examples = [];
  for (const line of lines) {
    const ids = [SPECIAL.BOS, ...encodeText(line, tokenToId), SPECIAL.BOS];
    for (let i = 0; i < ids.length - 1; i++) {
      const context = new Array(CONTEXT).fill(SPECIAL.PAD);
      const sourceStart = Math.max(0, i - CONTEXT + 1);
      const recent = ids.slice(sourceStart, i + 1);
      const offset = CONTEXT - recent.length;
      for (let j = 0; j < recent.length; j++) context[offset + j] = recent[j];
      examples.push({ x: context, y: ids[i + 1] });
    }
  }
  return examples;
}

function createModel(lines, seed = 20261220) {
  const vocab = createVocab(lines);
  const vocabSize = vocab.length;
  const tokenToId = new Map(vocab.map((token, id) => [token, id]));
  const rand = seededRandom(seed);
  const scale = 0.08;
  const embedding = new Float32Array(vocabSize * EMBED);
  const w1 = new Float32Array(CONTEXT * EMBED * HIDDEN);
  const b1 = new Float32Array(HIDDEN);
  const w2 = new Float32Array(HIDDEN * vocabSize);
  const b2 = new Float32Array(vocabSize);
  for (let i = 0; i < embedding.length; i++) embedding[i] = (rand() * 2 - 1) * scale;
  for (let i = 0; i < w1.length; i++) w1[i] = (rand() * 2 - 1) * scale;
  for (let i = 0; i < w2.length; i++) w2[i] = (rand() * 2 - 1) * scale;
  return {
    version: 1, vocab, context: CONTEXT, embed: EMBED, hidden: HIDDEN,
    embedding, w1, b1, w2, b2, trainedSteps: 0
  };
}

function validateModel(candidate) {
  if (!candidate || candidate.version !== 1 || !Array.isArray(candidate.vocab)) {
    throw new Error("保存モデルの形式が不正です。");
  }
  const v = candidate.vocab.length;
  if (candidate.context !== CONTEXT || candidate.embed !== EMBED || candidate.hidden !== HIDDEN) {
    throw new Error("モデル構造のバージョンが一致しません。");
  }
  const sizes = [
    ["embedding", v * EMBED], ["w1", CONTEXT * EMBED * HIDDEN],
    ["b1", HIDDEN], ["w2", HIDDEN * v], ["b2", v]
  ];
  for (const [key, size] of sizes) {
    if (!candidate[key] || candidate[key].length !== size) {
      throw new Error(`モデル重み ${key} のサイズが一致しません。`);
    }
  }
}

function toModelObject(source) {
  return {
    version: source.version, vocab: source.vocab.slice(),
    context: source.context, embed: source.embed, hidden: source.hidden,
    embedding: new Float32Array(source.embedding),
    w1: new Float32Array(source.w1), b1: new Float32Array(source.b1),
    w2: new Float32Array(source.w2), b2: new Float32Array(source.b2),
    trainedSteps: source.trainedSteps || 0
  };
}

function forward(current, contextIds) {
  const { vocab, embedding, w1, b1, w2, b2 } = current;
  const vocabSize = vocab.length;
  const inputSize = CONTEXT * EMBED;
  const input = new Float32Array(inputSize);
  for (let t = 0; t < CONTEXT; t++) {
    const token = contextIds[t] ?? SPECIAL.PAD;
    const base = token * EMBED;
    const dest = t * EMBED;
    for (let e = 0; e < EMBED; e++) input[dest + e] = embedding[base + e];
  }
  const hiddenPre = new Float32Array(HIDDEN);
  const hiddenState = new Float32Array(HIDDEN);
  for (let h = 0; h < HIDDEN; h++) {
    let value = b1[h];
    for (let i = 0; i < inputSize; i++) value += input[i] * w1[i * HIDDEN + h];
    hiddenPre[h] = value;
    hiddenState[h] = Math.tanh(value);
  }
  const logits = new Float32Array(vocabSize);
  let maxLogit = -Infinity;
  for (let v = 0; v < vocabSize; v++) {
    let value = b2[v];
    for (let h = 0; h < HIDDEN; h++) value += hiddenState[h] * w2[h * vocabSize + v];
    logits[v] = value;
    if (value > maxLogit) maxLogit = value;
  }
  const probabilities = new Float32Array(vocabSize);
  let sum = 0;
  for (let v = 0; v < vocabSize; v++) {
    const p = Math.exp(logits[v] - maxLogit);
    probabilities[v] = p;
    sum += p;
  }
  for (let v = 0; v < vocabSize; v++) probabilities[v] /= sum;
  return { input, hiddenState, probabilities };
}

function trainOne(current, example, learningRate) {
  const { vocab, embedding, w1, b1, w2, b2 } = current;
  const vocabSize = vocab.length;
  const f = forward(current, example.x);
  const probs = f.probabilities;
  const target = example.y;
  const loss = -Math.log(Math.max(probs[target], 1e-9));
  const dLogits = new Float32Array(vocabSize);
  for (let v = 0; v < vocabSize; v++) dLogits[v] = probs[v] - (v === target ? 1 : 0);

  const dHidden = new Float32Array(HIDDEN);
  for (let h = 0; h < HIDDEN; h++) {
    let gradient = 0;
    const base = h * vocabSize;
    for (let v = 0; v < vocabSize; v++) gradient += w2[base + v] * dLogits[v];
    dHidden[h] = gradient * (1 - f.hiddenState[h] * f.hiddenState[h]);
  }

  const dInput = new Float32Array(CONTEXT * EMBED);
  for (let i = 0; i < dInput.length; i++) {
    const base = i * HIDDEN;
    let gradient = 0;
    for (let h = 0; h < HIDDEN; h++) gradient += w1[base + h] * dHidden[h];
    dInput[i] = gradient;
  }

  // A small global gradient cap keeps early mobile training numerically stable.
  let squaredNorm = 0;
  for (const value of dLogits) squaredNorm += value * value;
  for (const value of dHidden) squaredNorm += value * value;
  for (const value of dInput) squaredNorm += value * value;
  const scale = squaredNorm > 100 ? 10 / Math.sqrt(squaredNorm) : 1;
  const lr = learningRate * scale;

  for (let h = 0; h < HIDDEN; h++) b1[h] -= lr * dHidden[h];
  for (let i = 0; i < f.input.length; i++) {
    const value = f.input[i];
    if (value === 0) continue;
    const base = i * HIDDEN;
    for (let h = 0; h < HIDDEN; h++) w1[base + h] -= lr * value * dHidden[h];
  }

  for (let t = 0; t < CONTEXT; t++) {
    const token = example.x[t] ?? SPECIAL.PAD;
    const base = token * EMBED;
    const inputBase = t * EMBED;
    for (let e = 0; e < EMBED; e++) embedding[base + e] -= lr * dInput[inputBase + e];
  }

  for (let h = 0; h < HIDDEN; h++) {
    const base = h * vocabSize;
    const hValue = f.hiddenState[h];
    for (let v = 0; v < vocabSize; v++) w2[base + v] -= lr * hValue * dLogits[v];
  }
  for (let v = 0; v < vocabSize; v++) b2[v] -= lr * dLogits[v];
  current.trainedSteps += 1;
  return loss;
}

function evaluate(current, examples, maxSamples = 256) {
  if (!examples.length) return null;
  const count = Math.min(examples.length, maxSamples);
  const stride = Math.max(1, Math.floor(examples.length / count));
  let loss = 0;
  let used = 0;
  for (let i = 0; i < examples.length && used < count; i += stride) {
    const result = forward(current, examples[i].x);
    loss += -Math.log(Math.max(result.probabilities[examples[i].y], 1e-9));
    used++;
  }
  return loss / Math.max(used, 1);
}

function contextForPrompt(text, current) {
  const map = new Map(current.vocab.map((token, id) => [token, id]));
  const ids = encodeText(text, map);
  const context = new Array(CONTEXT).fill(SPECIAL.PAD);
  const tail = ids.slice(-CONTEXT);
  for (let i = 0; i < tail.length; i++) context[CONTEXT - tail.length + i] = tail[i];
  return context;
}

function sampleNext(current, context, temperature = 0.85) {
  const raw = forward(current, context).probabilities;
  const result = new Float64Array(raw);
  // PAD and UNK are input/control symbols, never user-facing generated text.
  result[SPECIAL.PAD] = 0;
  result[SPECIAL.UNK] = 0;
  let baseSum = 0;
  for (const value of result) baseSum += value;
  if (!Number.isFinite(baseSum) || baseSum <= 0) return SPECIAL.BOS;
  for (let i = 0; i < result.length; i++) result[i] /= baseSum;

  if (temperature <= 0) {
    let best = 3;
    for (let i = 4; i < result.length; i++) if (result[i] > result[best]) best = i;
    return best;
  }
  const adjusted = new Float64Array(result.length);
  let sum = 0;
  for (let i = 0; i < result.length; i++) {
    adjusted[i] = result[i] > 0 ? Math.pow(result[i], 1 / temperature) : 0;
    sum += adjusted[i];
  }
  if (!Number.isFinite(sum) || sum <= 0) return SPECIAL.BOS;
  let threshold = Math.random() * sum;
  for (let i = 0; i < adjusted.length; i++) {
    threshold -= adjusted[i];
    if (threshold <= 0) return i;
  }
  return adjusted.length - 1;
}

function generate(current, prompt, maxTokens = 80, temperature = 0.85) {
  const context = contextForPrompt(prompt, current);
  let answer = "";
  for (let i = 0; i < maxTokens; i++) {
    const id = sampleNext(current, context, temperature);
    if (id <= SPECIAL.BOS) break;
    const token = current.vocab[id];
    if (!token || token.startsWith("<")) break;
    answer += token;
    context.shift();
    context.push(id);
    if (answer.includes("\nユーザー：")) break;
  }
  return answer;
}

function snapshot(current, trainLoss, valLoss) {
  return {
    version: current.version, vocab: current.vocab.slice(),
    context: current.context, embed: current.embed, hidden: current.hidden,
    embedding: new Float32Array(current.embedding),
    w1: new Float32Array(current.w1), b1: new Float32Array(current.b1),
    w2: new Float32Array(current.w2), b2: new Float32Array(current.b2),
    trainedSteps: current.trainedSteps,
    metrics: { trainLoss, valLoss, savedAt: new Date().toISOString() }
  };
}

async function yieldToMessages() {
  await new Promise(resolve => setTimeout(resolve, 0));
}

async function train(payload) {
  if (!model || !trainingData) throw new Error("先に学習データを準備してください。");
  const examples = trainingData.examples;
  const validation = trainingData.validation;
  const steps = Math.max(1, Math.min(10000, Number(payload.steps) || DEFAULT_STEPS));
  const learningRate = Math.max(0.0001, Math.min(0.2, Number(payload.learningRate) || 0.025));
  const runStart = performance.now();
  paused = false;
  stopRequested = false;
  let runningLoss = 0;
  let chunkLoss = 0;

  for (let step = 1; step <= steps; step++) {
    if (paused || stopRequested) break;
    const example = examples[Math.floor(Math.random() * examples.length)];
    const loss = trainOne(model, example, learningRate);
    runningLoss += loss;
    chunkLoss += loss;

    if (step % 25 === 0 || step === steps) {
      const trainLoss = chunkLoss / Math.min(25, step);
      chunkLoss = 0;
      const valLoss = evaluate(model, validation);
      self.postMessage({
        type: "progress",
        step: model.trainedSteps,
        runStep: step,
        totalSteps: steps,
        trainLoss,
        valLoss,
        elapsedMs: Math.round(performance.now() - runStart),
        vocabSize: model.vocab.length
      });
      self.postMessage({
        type: "checkpoint",
        checkpoint: snapshot(model, trainLoss, valLoss)
      });
    }
    if (step % 5 === 0) await yieldToMessages();
  }

  const pausedNow = paused || stopRequested;
  self.postMessage({
    type: pausedNow ? "paused" : "complete",
    step: model.trainedSteps,
    averageTrainLoss: runningLoss / Math.max(1, Math.min(steps, model.trainedSteps)),
    valLoss: evaluate(model, validation),
    elapsedMs: Math.round(performance.now() - runStart),
    checkpoint: snapshot(model, null, evaluate(model, validation))
  });
}

self.onmessage = async event => {
  const message = event.data || {};
  try {
    if (message.type === "prepare") {
      const sourceText = String(message.text || "");
      if (Array.from(sourceText).length > 20000) throw new Error("学習テキストが長すぎます。初回試験では20,000文字以内にしてください。");
      const lines = sourceText.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      if (lines.length < 4) throw new Error("学習用の行を4行以上用意してください。");
      if (lines.length > 400) throw new Error("学習行が多すぎます。初回試験では400行以内にしてください。");
      const shuffled = lines.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const splitAt = Math.max(2, Math.min(shuffled.length - 1, Math.floor(shuffled.length * 0.85)));
      const trainLines = shuffled.slice(0, splitAt);
      const validationLines = shuffled.slice(splitAt);
      if (message.resumeCheckpoint) {
        const restored = toModelObject(message.resumeCheckpoint);
        validateModel(restored);
        model = restored;
      } else {
        model = createModel(lines, Number(message.seed) || 20261220);
      }
      const map = new Map(model.vocab.map((token, id) => [token, id]));
      const examples = makeExamples(trainLines, map);
      const validation = makeExamples(validationLines, map);
      trainingData = { examples, validation };
      self.postMessage({
        type: "prepared",
        vocabSize: model.vocab.length,
        trainLines: trainLines.length,
        validationLines: validationLines.length,
        trainExamples: examples.length,
        validationExamples: validation.length,
        parameterCount: model.embedding.length + model.w1.length + model.b1.length + model.w2.length + model.b2.length
      });
    } else if (message.type === "train") {
      await train(message);
    } else if (message.type === "pause") {
      paused = true;
    } else if (message.type === "load") {
      const loaded = toModelObject(message.checkpoint);
      validateModel(loaded);
      model = loaded;
      trainingData = null;
      self.postMessage({ type: "loaded", step: model.trainedSteps, vocabSize: model.vocab.length });
    } else if (message.type === "generate") {
      if (!model) throw new Error("学習済みモデルがありません。");
      const start = performance.now();
      const text = generate(model, String(message.prompt || ""), message.maxTokens || 80, message.temperature ?? 0.85);
      self.postMessage({ type: "generated", text, elapsedMs: Math.round(performance.now() - start) });
    } else if (message.type === "inspect") {
      self.postMessage({
        type: "inspected",
        model: model ? {
          vocabSize: model.vocab.length, trainedSteps: model.trainedSteps,
          parameterCount: model.embedding.length + model.w1.length + model.b1.length + model.w2.length + model.b2.length
        } : null
      });
    }
  } catch (error) {
    self.postMessage({ type: "error", message: String(error?.message || error) });
  }
};
