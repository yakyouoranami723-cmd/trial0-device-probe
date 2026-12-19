'use strict';

const MODEL_ID = 'onnx-community/SmolLM2-135M-Instruct-ONNX';
const PROFILE = Object.freeze({
  task: 'text-generation',
  model: MODEL_ID,
  device: 'wasm',
  dtype: 'q4f16',
  cacheKey: 'trial0-smollm135-v060',
  transformersVersion: '4.3.2',
  maxNewTokens: 16,
  repetitionPenalty: 1.15,
  noRepeatNgramSize: 3,
  maxGenerationsPerLoad: 2
});
const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';
const EXPECTED_ORT_VERSION = '1.31.0-dev.20260914-8d85527a0';

export function createZerochiModelAdapter() {
  let transformers = null;
  let model = null;
  let generations = 0;
  let lastCacheReport = null;
  let loadDurationMs = null;
  let modelDownloadAttempted = false;

  async function ensureRuntime() {
    if (transformers) return transformers;
    if (!navigator.onLine) throw new Error('\u521d\u56de\u306e\u5b9f\u884c\u30e9\u30a4\u30d6\u30e9\u30ea\u78ba\u8a8d\u306b\u306f\u30cd\u30c3\u30c8\u63a5\u7d9a\u304c\u5fc5\u8981\u3067\u3059\u3002\u30e2\u30c7\u30eb\u672c\u4f53\u306f\u53d6\u5f97\u3057\u307e\u305b\u3093\u3002');
    const module = await import(TRANSFORMERS_URL);
    module.env.useBrowserCache = true;
    module.env.useWasmCache = true;
    module.env.cacheKey = PROFILE.cacheKey;
    module.env.allowLocalModels = false;
    module.env.allowRemoteModels = true;

    const onnx = module.env.backends?.onnx;
    const runtimeVersion = onnx?.versions?.web;
    const wasm = onnx?.wasm;
    if (runtimeVersion !== EXPECTED_ORT_VERSION || !wasm) {
      throw new Error(`\u60f3\u5b9a\u5916\u306eONNX Runtime\u3067\u3059\uff08${String(runtimeVersion || '\u4e0d\u660e')}\uff09\u3002\u5b89\u5168\u306e\u305f\u3081\u8d77\u52d5\u3092\u4e2d\u6b62\u3057\u307e\u3057\u305f\u3002`);
    }

    const runtimeBase = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${runtimeVersion}/dist/`;
    wasm.wasmPaths = {
      mjs: `${runtimeBase}ort-wasm-simd-threaded.mjs`,
      wasm: `${runtimeBase}ort-wasm-simd-threaded.wasm`
    };
    wasm.numThreads = 1;

    const nativeFetch = globalThis.fetch.bind(globalThis);
    module.env.fetch = async (input, init) => {
      const rawUrl = typeof input === 'string' ? input : (input?.url || String(input));
      const url = new URL(rawUrl, location.href);
      if (url.origin !== location.origin && url.hostname !== 'cdn.jsdelivr.net') {
        if (url.hostname === 'huggingface.co' || url.hostname.endsWith('.huggingface.co')) {
          modelDownloadAttempted = true;
        }
        throw new Error(`\u5916\u90e8\u30e2\u30c7\u30eb\u53d6\u5f97\u3092\u906e\u65ad\u3057\u307e\u3057\u305f: ${url.hostname}`);
      }
      return nativeFetch(input, init);
    };

    transformers = module;
    return transformers;
  }

  async function inspectCache() {
    const module = await ensureRuntime();
    const result = await module.ModelRegistry.is_pipeline_cached_files(
      PROFILE.task,
      PROFILE.model,
      { device: PROFILE.device, dtype: PROFILE.dtype }
    );
    const files = Array.isArray(result?.files) ? result.files : [];
    const valid = files.length > 0 && files.every(file => typeof file?.file === 'string' && typeof file?.cached === 'boolean');
    const cachedCount = files.filter(file => file.cached === true).length;
    lastCacheReport = {
      allCached: result?.allCached === true && valid && cachedCount === files.length,
      cachedCount,
      totalFiles: files.length,
      missingFiles: files.filter(file => file.cached !== true).map(file => String(file.file).slice(0, 120)).slice(0, 8)
    };
    return { ...lastCacheReport };
  }

  async function load() {
    if (model) return { alreadyLoaded: true, cache: lastCacheReport, loadDurationMs };
    const cache = await inspectCache();
    if (!cache.allCached) {
      throw new Error(`\u30e2\u30c7\u30eb\u30ad\u30e3\u30c3\u30b7\u30e5\u304c\u4e0d\u8db3\u3057\u3066\u3044\u307e\u3059\uff08${cache.cachedCount}/${cache.totalFiles}\uff09\u3002\u4eca\u56de\u306f\u30c0\u30a6\u30f3\u30ed\u30fc\u30c9\u305b\u305a\u505c\u6b62\u3057\u307e\u3057\u305f\u3002`);
    }
    const module = await ensureRuntime();
    const started = performance.now();
    // This pipeline call is reached only after the full existing cache passes.
    // HF fetches are blocked above, so missing model files cannot be downloaded.
    model = await module.pipeline(PROFILE.task, PROFILE.model, {
      device: PROFILE.device,
      dtype: PROFILE.dtype
    });
    loadDurationMs = Math.round(performance.now() - started);
    generations = 0;
    return { alreadyLoaded: false, cache, loadDurationMs };
  }

  async function generate(messages) {
    if (!model) throw new Error('AI\u30e2\u30c7\u30eb\u304c\u8d77\u52d5\u3057\u3066\u3044\u307e\u305b\u3093\u3002');
    if (generations >= PROFILE.maxGenerationsPerLoad) throw new Error('1\u56de\u306e\u8d77\u52d5\u3067\u8a31\u53ef\u3055\u308c\u305f2\u56de\u306e\u751f\u6210\u3092\u4f7f\u3044\u5207\u308a\u307e\u3057\u305f\u3002');
    generations += 1;
    const started = performance.now();
    const output = await model(messages, {
      max_new_tokens: PROFILE.maxNewTokens,
      do_sample: false,
      repetition_penalty: PROFILE.repetitionPenalty,
      no_repeat_ngram_size: PROFILE.noRepeatNgramSize
    });
    const generated = output?.[0]?.generated_text;
    let answer = '';
    if (Array.isArray(generated)) answer = String(generated.at(-1)?.content || '');
    else if (typeof generated === 'string') answer = generated;
    return {
      answer: answer.trim(),
      elapsedMs: Math.round(performance.now() - started),
      generationNumber: generations
    };
  }

  async function release() {
    if (!model) return false;
    const previous = model;
    model = null;
    try { await previous.dispose?.(); }
    finally { generations = 0; }
    return true;
  }

  return {
    profile: { ...PROFILE },
    inspectCache,
    load,
    generate,
    release,
    get status() {
      return {
        loaded: Boolean(model),
        generations,
        maxGenerations: PROFILE.maxGenerationsPerLoad,
        loadDurationMs,
        modelDownloadAttempted,
        cache: lastCacheReport ? { ...lastCacheReport } : null
      };
    }
  };
}
