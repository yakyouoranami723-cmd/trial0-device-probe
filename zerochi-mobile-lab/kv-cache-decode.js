(function (root, factory) {
  const api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ZerochiKVCacheDecode = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";
  const Base = root && root.ZerochiDecoderForward
    ? root.ZerochiDecoderForward
    : (typeof require === "function" ? require("./decoder-forward.js") : null);
  if (!Base) throw new Error("decoder-forward.js must be loaded before kv-cache-decode.js");

  const DEFAULT_OPTIONS = Object.freeze({
    sequence: 12,
    promptLength: 6,
    width: 96,
    heads: 4,
    hidden: 384,
    vocab: 384,
    layers: 2,
    maxSequence: 16,
    seed: 20261221
  });

  function assertOptions(options) {
    const o = { ...DEFAULT_OPTIONS, ...(options || {}) };
    for (const key of ["sequence", "promptLength", "width", "heads", "hidden", "vocab", "layers", "maxSequence"]) {
      if (!Number.isInteger(o[key]) || o[key] <= 0) throw new RangeError(key + " must be a positive integer");
    }
    if (o.promptLength >= o.sequence) throw new RangeError("promptLength must be shorter than sequence");
    if (o.sequence > o.maxSequence) throw new RangeError("sequence must not exceed maxSequence");
    if (o.width % o.heads !== 0) throw new RangeError("width must be divisible by heads");
    if (o.width > 512 || o.hidden > 2048 || o.vocab > 8192 || o.layers > 8 || o.sequence > 32) {
      throw new RangeError("KV-cache diagnostic dimensions exceed the safe test cap");
    }
    return o;
  }

  function linear(x, w, b, inputWidth, outputWidth) {
    const out = new Float32Array(outputWidth);
    for (let col = 0; col < outputWidth; col++) {
      let sum = b ? b[col] : 0;
      for (let k = 0; k < inputWidth; k++) sum += x[k] * w[k * outputWidth + col];
      out[col] = sum;
    }
    return out;
  }

  function layerNorm(x, gamma, beta) {
    const width = x.length;
    let mean = 0;
    for (let i = 0; i < width; i++) mean += x[i];
    mean /= width;
    let variance = 0;
    for (let i = 0; i < width; i++) {
      const d = x[i] - mean;
      variance += d * d;
    }
    variance /= width;
    const inv = 1 / Math.sqrt(variance + 1e-5);
    const out = new Float32Array(width);
    for (let i = 0; i < width; i++) out[i] = (x[i] - mean) * inv * gamma[i] + beta[i];
    return out;
  }

  function residual(a, b) {
    const out = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) out[i] = a[i] + b[i];
    return out;
  }

  function gelu(x) {
    const out = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      const value = x[i];
      const scaled = value * 0.7071067811865476;
      const sign = scaled >= 0 ? 1 : -1;
      const a = Math.abs(scaled);
      const t = 1 / (1 + 0.3275911 * a);
      const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592);
      const erf = sign * (1 - poly * t * Math.exp(-a * a));
      out[i] = 0.5 * value * (1 + erf);
    }
    return out;
  }

  function cachedAttention(qkv, keyCache, valueCache, position, width, heads) {
    const headDim = width / heads;
    const scale = 1 / Math.sqrt(headDim);
    const out = new Float32Array(width);
    for (let head = 0; head < heads; head++) {
      const scores = new Float32Array(position + 1);
      let maxScore = -Infinity;
      for (let key = 0; key <= position; key++) {
        let dot = 0;
        for (let d = 0; d < headDim; d++) {
          dot += qkv[head * headDim + d] * keyCache[key * width + head * headDim + d];
        }
        scores[key] = dot * scale;
        maxScore = Math.max(maxScore, scores[key]);
      }
      let denominator = 0;
      for (let key = 0; key <= position; key++) {
        scores[key] = Math.exp(scores[key] - maxScore);
        denominator += scores[key];
      }
      for (let d = 0; d < headDim; d++) {
        let total = 0;
        for (let key = 0; key <= position; key++) {
          total += (scores[key] / denominator) * valueCache[key * width + head * headDim + d];
        }
        out[head * headDim + d] = total;
      }
    }
    return out;
  }

  function runCpuCachedReference(fixture) {
    const c = fixture.config;
    const cache = fixture.blocks.map(() => ({
      keys: new Float32Array(c.maxSequence * c.width),
      values: new Float32Array(c.maxSequence * c.width)
    }));
    const logitsByPosition = [];
    const nextTokenIds = [];
    const stageRows = [];

    for (let position = 0; position < c.sequence; position++) {
      const tokenId = fixture.tokenIds[position];
      const x = new Float32Array(c.width);
      for (let d = 0; d < c.width; d++) {
        x[d] = fixture.tokenEmbedding[tokenId * c.width + d] + fixture.positionEmbedding[position * c.width + d];
      }
      let hidden = x;
      const rowStages = {};
      for (let layer = 0; layer < c.layers; layer++) {
        const b = fixture.blocks[layer];
        const kv = cache[layer];
        const prefix = "block" + layer + ".";
        const norm1 = layerNorm(hidden, b.ln1Gamma, b.ln1Beta);
        rowStages[prefix + "layerNorm1"] = norm1;
        const qkv = linear(norm1, b.qkvWeight, b.qkvBias, c.width, 3 * c.width);
        rowStages[prefix + "qkvProjection"] = qkv;
        for (let d = 0; d < c.width; d++) {
          kv.keys[position * c.width + d] = qkv[c.width + d];
          kv.values[position * c.width + d] = qkv[2 * c.width + d];
        }
        const attended = cachedAttention(qkv, kv.keys, kv.values, position, c.width, c.heads);
        rowStages[prefix + "causalAttention"] = attended;
        const projected = linear(attended, b.attentionWeight, b.attentionBias, c.width, c.width);
        rowStages[prefix + "attentionProjection"] = projected;
        const residual1 = residual(hidden, projected);
        rowStages[prefix + "residual1"] = residual1;
        const norm2 = layerNorm(residual1, b.ln2Gamma, b.ln2Beta);
        rowStages[prefix + "layerNorm2"] = norm2;
        const up = linear(norm2, b.ffnUpWeight, b.ffnUpBias, c.width, c.hidden);
        rowStages[prefix + "ffnUp"] = up;
        const activated = gelu(up);
        rowStages[prefix + "gelu"] = activated;
        const down = linear(activated, b.ffnDownWeight, b.ffnDownBias, c.hidden, c.width);
        rowStages[prefix + "ffnDown"] = down;
        hidden = residual(residual1, down);
        rowStages[prefix + "finalResidual"] = hidden;
      }
      const finalNorm = layerNorm(hidden, fixture.finalGamma, fixture.finalBeta);
      rowStages.finalNorm = finalNorm;
      // The output head is tied to tokenEmbedding, stored as [vocab, width], not [width, vocab].
      const logits = new Float32Array(c.vocab);
      for (let token = 0; token < c.vocab; token++) {
        let sum = 0;
        for (let d = 0; d < c.width; d++) sum += finalNorm[d] * fixture.tokenEmbedding[token * c.width + d];
        logits[token] = sum;
      }
      rowStages.logits = logits;
      let best = 0;
      for (let token = 1; token < c.vocab; token++) if (logits[token] > logits[best]) best = token;
      logitsByPosition.push(logits);
      nextTokenIds.push(best);
      stageRows.push(rowStages);
    }
    return { logitsByPosition, nextTokenIds, stageRows, cache };
  }

  function compareArrays(actual, expected, atol, rtol) {
    if (!actual || !expected || actual.length !== expected.length) {
      return { passed: false, mismatches: -1, reason: "array length mismatch" };
    }
    let maxAbs = 0, maxRel = 0, mismatches = 0;
    for (let i = 0; i < actual.length; i++) {
      const abs = Math.abs(actual[i] - expected[i]);
      const rel = abs / Math.max(Math.abs(expected[i]), 1e-8);
      maxAbs = Math.max(maxAbs, abs);
      maxRel = Math.max(maxRel, rel);
      if (!Number.isFinite(actual[i]) || abs > atol + rtol * Math.abs(expected[i])) mismatches++;
    }
    return {
      passed: mismatches === 0,
      maxAbsoluteError: Number(maxAbs.toPrecision(6)),
      maxRelativeError: Number(maxRel.toPrecision(6)),
      mismatches,
      tolerance: { absolute: atol, relative: rtol }
    };
  }

  function shaderSources() {
    const norm = [
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> x:array<f32>;",
      "@group(0) @binding(1) var<storage,read> gamma:array<f32>;",
      "@group(0) @binding(2) var<storage,read> beta:array<f32>;",
      "@group(0) @binding(3) var<storage,read_write> y:array<f32>;",
      "@group(0) @binding(4) var<uniform> p:P;",
      "@compute @workgroup_size(1) fn main(@builtin(global_invocation_id) gid:vec3<u32>){",
      "let row=gid.x;if(row>=p.dims.x){return;}let w=p.dims.y;var mean=0.0;",
      "for(var i=0u;i<w;i=i+1u){mean=mean+x[row*w+i];}mean=mean/f32(w);var variance=0.0;",
      "for(var i=0u;i<w;i=i+1u){let d=x[row*w+i]-mean;variance=variance+d*d;}",
      "variance=variance/f32(w);let inv=inverseSqrt(variance+0.00001);",
      "for(var i=0u;i<w;i=i+1u){y[row*w+i]=(x[row*w+i]-mean)*inv*gamma[i]+beta[i];}}"
    ].join("\n");
    const linearShader = [
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> x:array<f32>;",
      "@group(0) @binding(1) var<storage,read> w:array<f32>;",
      "@group(0) @binding(2) var<storage,read> b:array<f32>;",
      "@group(0) @binding(3) var<storage,read_write> y:array<f32>;",
      "@group(0) @binding(4) var<uniform> p:P;",
      "@compute @workgroup_size(8,8,1) fn main(@builtin(global_invocation_id) gid:vec3<u32>){",
      "let row=gid.y;let col=gid.x;let rows=p.dims.x;let ow=p.dims.y;let iw=p.dims.z;",
      "if(row>=rows||col>=ow){return;}var sum=b[col];",
      "for(var k=0u;k<iw;k=k+1u){sum=sum+x[row*iw+k]*w[k*ow+col];}",
      "y[row*ow+col]=sum;}"
    ].join("\n");
    const embedding = [
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> tokenId:array<u32>;",
      "@group(0) @binding(1) var<storage,read> tokenEmbedding:array<f32>;",
      "@group(0) @binding(2) var<storage,read> positionEmbedding:array<f32>;",
      "@group(0) @binding(3) var<storage,read_write> out:array<f32>;",
      "@group(0) @binding(4) var<uniform> p:P;",
      "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){",
      "let d=gid.x;if(d>=p.dims.y){return;}let id=tokenId[0];let pos=p.dims.x;let width=p.dims.y;",
      "out[d]=tokenEmbedding[id*width+d]+positionEmbedding[pos*width+d];}"
    ].join("\n");
    const cacheWrite = [
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> qkv:array<f32>;",
      "@group(0) @binding(1) var<storage,read_write> keyCache:array<f32>;",
      "@group(0) @binding(2) var<storage,read_write> valueCache:array<f32>;",
      "@group(0) @binding(3) var<uniform> p:P;",
      "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){",
      "let d=gid.x;let pos=p.dims.x;let width=p.dims.y;if(d>=width){return;}",
      "keyCache[pos*width+d]=qkv[width+d];valueCache[pos*width+d]=qkv[2u*width+d];}"
    ].join("\n");
    const attention = [
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> qkv:array<f32>;",
      "@group(0) @binding(1) var<storage,read> keyCache:array<f32>;",
      "@group(0) @binding(2) var<storage,read> valueCache:array<f32>;",
      "@group(0) @binding(3) var<storage,read_write> out:array<f32>;",
      "@group(0) @binding(4) var<uniform> p:P;",
      "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){",
      "let col=gid.x;let pos=p.dims.x;let width=p.dims.y;let heads=p.dims.z;let hd=p.dims.w;",
      "if(col>=width){return;}let head=col/hd;let d=col%hd;let scale=inverseSqrt(f32(hd));",
      "var maxScore=-3.402823e38;",
      "for(var key=0u;key<=pos;key=key+1u){var dotValue=0.0;",
      "for(var t=0u;t<hd;t=t+1u){dotValue=dotValue+qkv[head*hd+t]*keyCache[key*width+head*hd+t];}",
      "maxScore=max(maxScore,dotValue*scale);}",
      "var denom=0.0;var weighted=0.0;",
      "for(var key=0u;key<=pos;key=key+1u){var dotValue=0.0;",
      "for(var t=0u;t<hd;t=t+1u){dotValue=dotValue+qkv[head*hd+t]*keyCache[key*width+head*hd+t];}",
      "let weight=exp(dotValue*scale-maxScore);denom=denom+weight;",
      "weighted=weighted+weight*valueCache[key*width+head*hd+d];}",
      "out[col]=weighted/denom;}"
    ].join("\n");
    const residualShader = [
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> a:array<f32>;",
      "@group(0) @binding(1) var<storage,read> b:array<f32>;",
      "@group(0) @binding(2) var<storage,read_write> out:array<f32>;",
      "@group(0) @binding(3) var<uniform> p:P;",
      "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){let i=gid.x;if(i<p.dims.x){out[i]=a[i]+b[i];}}"
    ].join("\n");
    const geluShader = [
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> x:array<f32>;",
      "@group(0) @binding(1) var<storage,read_write> y:array<f32>;",
      "@group(0) @binding(2) var<uniform> p:P;",
      "fn erfApprox(v:f32)->f32{let signValue=select(-1.0,1.0,v>=0.0);let a=abs(v);let t=1.0/(1.0+0.3275911*a);",
      "let poly=(((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592;",
      "return signValue*(1.0-poly*t*exp(-a*a));}",
      "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){let i=gid.x;if(i<p.dims.x){let v=x[i];y[i]=0.5*v*(1.0+erfApprox(v*0.70710678118));}}"
    ].join("\n");
    const logits = [
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> hidden:array<f32>;",
      "@group(0) @binding(1) var<storage,read> tiedEmbedding:array<f32>;",
      "@group(0) @binding(2) var<storage,read_write> out:array<f32>;",
      "@group(0) @binding(3) var<uniform> p:P;",
      "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){",
      "let token=gid.x;let vocab=p.dims.y;let width=p.dims.z;if(token>=vocab){return;}var sum=0.0;",
      "for(var d=0u;d<width;d=d+1u){sum=sum+hidden[d]*tiedEmbedding[token*width+d];}",
      "out[token]=sum;}"
    ].join("\n");
    return { norm, linear: linearShader, embedding, cacheWrite, attention, residual: residualShader, gelu: geluShader, logits };
  }

  function createGpuBuffer(device, data, usage, buffers) {
    const buffer = device.createBuffer({ size: Math.max(4, data.byteLength), usage });
    if (data.byteLength) device.queue.writeBuffer(buffer, 0, data);
    buffers.push(buffer);
    return buffer;
  }
  function createOutput(device, byteLength, buffers) {
    const buffer=device.createBuffer({size:Math.max(4,byteLength),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    buffers.push(buffer);return buffer;
  }
  function createUniform(device, values, buffers) {
    const data=new Uint32Array(values);
    const buffer=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    device.queue.writeBuffer(buffer,0,data);buffers.push(buffer);return buffer;
  }
  async function createPipeline(device, code, label) {
    const module=device.createShaderModule({code,label});
    if(typeof module.getCompilationInfo==="function") {
      const info=await module.getCompilationInfo();
      const errors=info.messages.filter(x=>x.type==="error");
      if(errors.length) throw new Error(label+": "+errors.map(x=>x.message).join(" | "));
    }
    device.pushErrorScope("validation");
    let result=null,thrown=null;
    try{result=device.createComputePipeline({layout:"auto",compute:{module,entryPoint:"main"},label});}
    catch(error){thrown=error;}
    const validation=await device.popErrorScope();
    if(thrown) throw thrown;
    if(validation) throw new Error(label+": "+validation.message);
    return result;
  }
  function dispatch(device, encoder, pipe, entries, wx, wy) {
    const group=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries});
    const pass=encoder.beginComputePass();
    pass.setPipeline(pipe);pass.setBindGroup(0,group);pass.dispatchWorkgroups(wx,wy||1,1);pass.end();
  }
  function makeBind(buffer) { return {buffer}; }

  async function runGpuCachedDecode(device, fixture, options, onProgress, onStep) {
    const c=fixture.config,width=c.width,hidden=c.hidden,vocab=c.vocab,headDim=width/c.heads;
    const buffers=[];
    const startSetup=performance.now();
    try {
      const shaders=shaderSources(),pipes={};
      for(const [key,code] of Object.entries(shaders)) pipes[key]=await createPipeline(device,code,"zerochi-kv-"+key);
      const usage=GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST;
      const tokenIdB=createGpuBuffer(device,new Uint32Array([fixture.tokenIds[0]]),usage,buffers);
      const tokenEmbeddingB=createGpuBuffer(device,fixture.tokenEmbedding,usage,buffers);
      const positionEmbeddingB=createGpuBuffer(device,fixture.positionEmbedding,usage,buffers);
      const embeddingB=createOutput(device,width*4,buffers);
      const pEmbedding=createUniform(device,[0,width,0,0],buffers);
      const pNorm=createUniform(device,[1,width,0,0],buffers);
      const pQkv=createUniform(device,[1,3*width,width,0],buffers);
      const pProjection=createUniform(device,[1,width,width,0],buffers);
      const pUp=createUniform(device,[1,hidden,width,0],buffers);
      const pDown=createUniform(device,[1,width,hidden,0],buffers);
      const pResidual=createUniform(device,[width,0,0,0],buffers);
      const pGelu=createUniform(device,[hidden,0,0,0],buffers);
      const pLogits=createUniform(device,[1,vocab,width,0],buffers);
      const perLayer=[];
      for(let layer=0;layer<c.layers;layer++) {
        const b=fixture.blocks[layer];
        const upload=data=>createGpuBuffer(device,data,usage,buffers);
        const make=length=>createOutput(device,length*4,buffers);
        const cacheBytes=new Float32Array(c.maxSequence*width);
        const state={
          weights:{
            ln1G:upload(b.ln1Gamma),ln1B:upload(b.ln1Beta),
            qkvW:upload(b.qkvWeight),qkvB:upload(b.qkvBias),
            attnW:upload(b.attentionWeight),attnB:upload(b.attentionBias),
            ln2G:upload(b.ln2Gamma),ln2B:upload(b.ln2Beta),
            upW:upload(b.ffnUpWeight),upB:upload(b.ffnUpBias),
            downW:upload(b.ffnDownWeight),downB:upload(b.ffnDownBias)
          },
          keyCache:upload(cacheBytes),valueCache:upload(cacheBytes),
          norm1:make(width),qkv:make(3*width),attention:make(width),projection:make(width),
          residual1:make(width),norm2:make(width),up:make(hidden),gelu:make(hidden),
          down:make(width),final:make(width),
          pAttention:createUniform(device,[0,width,c.heads,headDim],buffers),
          pCache:createUniform(device,[0,width,0,0],buffers)
        };
        perLayer.push(state);
      }
      const finalGamma=createGpuBuffer(device,fixture.finalGamma,usage,buffers);
      const finalBeta=createGpuBuffer(device,fixture.finalBeta,usage,buffers);
      const finalNorm=createOutput(device,width*4,buffers);
      const pFinalNorm=createUniform(device,[1,width,0,0],buffers);
      const logitsB=createOutput(device,vocab*4,buffers);
      const logitsStaging=device.createBuffer({size:vocab*4,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      buffers.push(logitsStaging);
      const setupMs=Math.round(performance.now()-startSetup);
      const steps=[];
      let totalGpuStepMs=0;
      for(let position=0;position<options.sequence;position++) {
        const stepStart=performance.now();
        const tokenId=fixture.tokenIds[position];
        device.queue.writeBuffer(tokenIdB,0,new Uint32Array([tokenId]));
        device.queue.writeBuffer(pEmbedding,0,new Uint32Array([position,width,0,0]));
        const encoder=device.createCommandEncoder({label:"zerochi-kv-step-"+position});
        dispatch(device,encoder,pipes.embedding,[
          {binding:0,resource:makeBind(tokenIdB)},{binding:1,resource:makeBind(tokenEmbeddingB)},
          {binding:2,resource:makeBind(positionEmbeddingB)},{binding:3,resource:makeBind(embeddingB)},
          {binding:4,resource:makeBind(pEmbedding)}
        ],Math.ceil(width/64),1);
        let current=embeddingB;
        for(let layer=0;layer<c.layers;layer++) {
          const s=perLayer[layer],w=s.weights;
          device.queue.writeBuffer(s.pAttention,0,new Uint32Array([position,width,c.heads,headDim]));
          device.queue.writeBuffer(s.pCache,0,new Uint32Array([position,width,0,0]));
          dispatch(device,encoder,pipes.norm,[
            {binding:0,resource:makeBind(current)},{binding:1,resource:makeBind(w.ln1G)},
            {binding:2,resource:makeBind(w.ln1B)},{binding:3,resource:makeBind(s.norm1)},
            {binding:4,resource:makeBind(pNorm)}
          ],1,1);
          dispatch(device,encoder,pipes.linear,[
            {binding:0,resource:makeBind(s.norm1)},{binding:1,resource:makeBind(w.qkvW)},
            {binding:2,resource:makeBind(w.qkvB)},{binding:3,resource:makeBind(s.qkv)},
            {binding:4,resource:makeBind(pQkv)}
          ],Math.ceil(3*width/8),1);
          dispatch(device,encoder,pipes.cacheWrite,[
            {binding:0,resource:makeBind(s.qkv)},{binding:1,resource:makeBind(s.keyCache)},
            {binding:2,resource:makeBind(s.valueCache)},{binding:3,resource:makeBind(s.pCache)}
          ],Math.ceil(width/64),1);
          dispatch(device,encoder,pipes.attention,[
            {binding:0,resource:makeBind(s.qkv)},{binding:1,resource:makeBind(s.keyCache)},
            {binding:2,resource:makeBind(s.valueCache)},{binding:3,resource:makeBind(s.attention)},
            {binding:4,resource:makeBind(s.pAttention)}
          ],Math.ceil(width/64),1);
          dispatch(device,encoder,pipes.linear,[
            {binding:0,resource:makeBind(s.attention)},{binding:1,resource:makeBind(w.attnW)},
            {binding:2,resource:makeBind(w.attnB)},{binding:3,resource:makeBind(s.projection)},
            {binding:4,resource:makeBind(pProjection)}
          ],Math.ceil(width/8),1);
          dispatch(device,encoder,pipes.residual,[
            {binding:0,resource:makeBind(current)},{binding:1,resource:makeBind(s.projection)},
            {binding:2,resource:makeBind(s.residual1)},{binding:3,resource:makeBind(pResidual)}
          ],Math.ceil(width/64),1);
          dispatch(device,encoder,pipes.norm,[
            {binding:0,resource:makeBind(s.residual1)},{binding:1,resource:makeBind(w.ln2G)},
            {binding:2,resource:makeBind(w.ln2B)},{binding:3,resource:makeBind(s.norm2)},
            {binding:4,resource:makeBind(pNorm)}
          ],1,1);
          dispatch(device,encoder,pipes.linear,[
            {binding:0,resource:makeBind(s.norm2)},{binding:1,resource:makeBind(w.upW)},
            {binding:2,resource:makeBind(w.upB)},{binding:3,resource:makeBind(s.up)},
            {binding:4,resource:makeBind(pUp)}
          ],Math.ceil(hidden/8),1);
          dispatch(device,encoder,pipes.gelu,[
            {binding:0,resource:makeBind(s.up)},{binding:1,resource:makeBind(s.gelu)},
            {binding:2,resource:makeBind(pGelu)}
          ],Math.ceil(hidden/64),1);
          dispatch(device,encoder,pipes.linear,[
            {binding:0,resource:makeBind(s.gelu)},{binding:1,resource:makeBind(w.downW)},
            {binding:2,resource:makeBind(w.downB)},{binding:3,resource:makeBind(s.down)},
            {binding:4,resource:makeBind(pDown)}
          ],Math.ceil(width/8),1);
          dispatch(device,encoder,pipes.residual,[
            {binding:0,resource:makeBind(s.residual1)},{binding:1,resource:makeBind(s.down)},
            {binding:2,resource:makeBind(s.final)},{binding:3,resource:makeBind(pResidual)}
          ],Math.ceil(width/64),1);
          current=s.final;
        }
        dispatch(device,encoder,pipes.norm,[
          {binding:0,resource:makeBind(current)},{binding:1,resource:makeBind(finalGamma)},
          {binding:2,resource:makeBind(finalBeta)},{binding:3,resource:makeBind(finalNorm)},
          {binding:4,resource:makeBind(pFinalNorm)}
        ],1,1);
        dispatch(device,encoder,pipes.logits,[
          {binding:0,resource:makeBind(finalNorm)},{binding:1,resource:makeBind(tokenEmbeddingB)},
          {binding:2,resource:makeBind(logitsB)},{binding:3,resource:makeBind(pLogits)}
        ],Math.ceil(vocab/64),1);
        encoder.copyBufferToBuffer(logitsB,0,logitsStaging,0,vocab*4);
        device.queue.submit([encoder.finish()]);
        await device.queue.onSubmittedWorkDone();
        await logitsStaging.mapAsync(GPUMapMode.READ);
        const copy=logitsStaging.getMappedRange().slice(0);
        logitsStaging.unmap();
        const gpuLogits=new Float32Array(copy);
        const stepGpuMs=Number((performance.now()-stepStart).toFixed(3));
        totalGpuStepMs+=stepGpuMs;
        if(typeof onProgress==="function") onProgress(position+1,options.sequence);
        let bestTokenId=0;
        for(let token=1;token<vocab;token++) if(gpuLogits[token]>gpuLogits[bestTokenId]) bestTokenId=token;
        steps.push({position,tokenId,logits:gpuLogits,gpuNextTokenId:bestTokenId,gpuStepWallMs:stepGpuMs});
        if(typeof onStep==="function") onStep(position,tokenId,gpuLogits,bestTokenId,stepGpuMs);
      }
      return {steps,setupMs,totalGpuStepMs,cacheBytesPerLayer:c.maxSequence*width*4*2};
    } finally {
      for(const buffer of buffers) try{buffer.destroy();}catch(_){}
    }
  }

  async function runKVCacheGeneration(options, onProgress) {
    if (typeof navigator === "undefined" || !navigator.gpu) {
      return { status: "unsupported", passed: false, error: "navigator.gpu is unavailable" };
    }
    const o=assertOptions(options);
    const fixture=Base.createSyntheticFixture({
      sequence:o.sequence,width:o.width,heads:o.heads,hidden:o.hidden,vocab:o.vocab,
      layers:o.layers,maxSequence:o.maxSequence,seed:o.seed
    });
    const promptTokenIds=Array.from(fixture.tokenIds.slice(0,o.promptLength));
    const adapter=await navigator.gpu.requestAdapter({powerPreference:"high-performance"})||await navigator.gpu.requestAdapter();
    if(!adapter) return {status:"unsupported",passed:false,error:"requestAdapter returned null"};
    const device=await adapter.requestDevice();
    try {
      // Independently check the CPU's incremental cache recurrence against full-prefix recomputation.
      const cpuCached=runCpuCachedReference(fixture);
      const cpuPrefixChecks=[];
      for(let position=0;position<o.sequence;position++) {
        fixture.config.sequence=position+1;
        const cpuFull=Base.runCpuReference(fixture);
        const expected=cpuFull.logits.slice(position*o.vocab,(position+1)*o.vocab);
        cpuPrefixChecks.push(compareArrays(cpuCached.logitsByPosition[position],expected,1e-5,1e-5));
      }
      const steps=[];
      const generatedTokenIds=[];
      let allPassed=cpuPrefixChecks.every(x=>x.passed);
      // The callback runs after every GPU token step and before the next one.
      // It checks the current prefix, then writes the GPU greedy token as the next input.
      const gpu=await runGpuCachedDecode(device,fixture,o,onProgress,(position,inputTokenId,gpuLogits,gpuBest,gpuStepWallMs)=>{
        fixture.config.sequence=position+1;
        const cpuFull=Base.runCpuReference(fixture);
        const expected=cpuFull.logits.slice(position*o.vocab,(position+1)*o.vocab);
        const result=compareArrays(gpuLogits,expected,0.005,0.005);
        let cpuBest=0;
        for(let token=1;token<o.vocab;token++) if(expected[token]>expected[cpuBest]) cpuBest=token;
        const tokenMatch=cpuBest===gpuBest;
        allPassed=allPassed&&result.passed&&tokenMatch;
        steps.push({
          position,inputTokenId,
          logitsParity:result,greedyTokenMatch:tokenMatch,
          cpuNextTokenId:cpuBest,gpuNextTokenId:gpuBest,gpuStepWallMs
        });
        if(position>=o.promptLength-1&&position<o.sequence-1) {
          fixture.tokenIds[position+1]=gpuBest;
          generatedTokenIds.push(gpuBest);
        }
      });
      const medianGpuStepMs=(()=>{
        const values=steps.map(x=>x.gpuStepWallMs).sort((a,b)=>a-b);
        return values[Math.floor(values.length/2)]||0;
      })();
      return {
        status:allPassed?"passed":"failed",passed:allPassed,
        architecture:"token-by-token greedy decoding with per-layer persistent K/V caches; GPU WGSL; full-prefix CPU parity",
        shape:{sequence:o.sequence,promptLength:o.promptLength,generatedTokenCount:generatedTokenIds.length,width:o.width,heads:o.heads,hidden:o.hidden,vocab:o.vocab,layers:o.layers,maxSequence:o.maxSequence},
        promptTokenIds,
        cache:{layers:o.layers,bytesPerLayer:gpu.cacheBytesPerLayer,totalBytes:gpu.cacheBytesPerLayer*o.layers,updatedOncePerToken:true},
        cpuCachedVsFullPrefix:{passed:cpuPrefixChecks.every(x=>x.passed),positions:cpuPrefixChecks.length,results:cpuPrefixChecks},
        steps,
        generatedTokenIds,
        timings:{pipelineAndBufferSetupMs:gpu.setupMs,totalGpuStepWallMs:Number(gpu.totalGpuStepMs.toFixed(3)),medianGpuStepWallMs:medianGpuStepMs},
        adapterInfo:(()=>{const info=adapter.info||{};return {vendor:info.vendor||null,architecture:info.architecture||null,device:info.device||null};})(),
        deviceLimits:{maxBufferSize:device.limits.maxBufferSize,maxStorageBufferBindingSize:device.limits.maxStorageBufferBindingSize,maxComputeInvocationsPerWorkgroup:device.limits.maxComputeInvocationsPerWorkgroup},
        note:"Synthetic deterministic weights only. Each GPU token step reuses per-layer K/V caches and generates the next greedy token. Every step is compared with a fresh full-prefix CPU forward. No trained model, backpropagation, Adam, long-context performance, or natural conversation is evaluated."
      };
    } finally {
      device.destroy();
    }
  }

  return {DEFAULT_OPTIONS,assertOptions,runCpuCachedReference,compareArrays,runKVCacheGeneration};
});
