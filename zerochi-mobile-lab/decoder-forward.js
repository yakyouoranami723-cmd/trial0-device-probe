(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.ZerochiDecoderForward = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const DEFAULT_CONFIG = Object.freeze({sequence:16,width:96,heads:4,hidden:384,vocab:384,layers:2,maxSequence:64,seed:20261220});

  function assertConfig(config) {
    const c = { ...DEFAULT_CONFIG, ...(config || {}) };
    for (const key of ["sequence","width","heads","hidden","vocab","layers","maxSequence"]) {
      if (!Number.isInteger(c[key]) || c[key] <= 0) throw new RangeError(key + " must be a positive integer");
    }
    if (c.sequence > c.maxSequence) throw new RangeError("sequence exceeds maxSequence");
    if (c.width % c.heads !== 0) throw new RangeError("width must be divisible by heads");
    if (c.width > 512 || c.hidden > 2048 || c.vocab > 8192 || c.layers > 8 || c.sequence > 64) {
      throw new RangeError("diagnostic dimensions exceed the safe test cap");
    }
    return c;
  }

  function makeData(length, seed) {
    let s = seed >>> 0;
    const out = new Float32Array(length);
    for (let i=0;i<length;i++) { s^=s<<13; s^=s>>>17; s^=s<<5; out[i]=(((s>>>0)%2001)/1000)-1; }
    return out;
  }
  function scaledData(length,seed,scale) {
    const out=makeData(length,seed);
    for(let i=0;i<out.length;i++) out[i]*=scale;
    return out;
  }

  function createSyntheticFixture(config) {
    const c=assertConfig(config);
    const tokenEmbedding=scaledData(c.vocab*c.width,c.seed+1,0.02);
    const positionEmbedding=scaledData(c.maxSequence*c.width,c.seed+2,0.02);
    const tokenIds=new Uint32Array(c.sequence);
    for(let i=0;i<c.sequence;i++) tokenIds[i]=(i*37+19)%c.vocab;
    const blocks=[];
    for(let layer=0;layer<c.layers;layer++) {
      const seed=c.seed+100+layer*20, ones=new Float32Array(c.width), zerosWidth=new Float32Array(c.width), zerosHidden=new Float32Array(c.hidden);
      ones.fill(1);
      blocks.push({
        ln1Gamma:ones.slice(),ln1Beta:zerosWidth.slice(),
        qkvWeight:scaledData(c.width*3*c.width,seed+1,0.02),qkvBias:new Float32Array(3*c.width),
        attentionWeight:scaledData(c.width*c.width,seed+2,0.02),attentionBias:new Float32Array(c.width),
        ln2Gamma:ones.slice(),ln2Beta:zerosWidth.slice(),
        ffnUpWeight:scaledData(c.width*c.hidden,seed+3,0.02),ffnUpBias:zerosHidden.slice(),
        ffnDownWeight:scaledData(c.hidden*c.width,seed+4,0.02),ffnDownBias:new Float32Array(c.width)
      });
    }
    const finalGamma=new Float32Array(c.width); finalGamma.fill(1);
    return {config:c,tokenIds,tokenEmbedding,positionEmbedding,blocks,finalGamma,finalBeta:new Float32Array(c.width)};
  }

  function linear(x,w,b,rows,inputWidth,outputWidth) {
    const out=new Float32Array(rows*outputWidth);
    for(let row=0;row<rows;row++) for(let col=0;col<outputWidth;col++) {
      let sum=b?b[col]:0;
      for(let k=0;k<inputWidth;k++) sum+=x[row*inputWidth+k]*w[k*outputWidth+col];
      out[row*outputWidth+col]=sum;
    }
    return out;
  }
  function layerNorm(x,gamma,beta,rows,width) {
    const out=new Float32Array(x.length),epsilon=1e-5;
    for(let row=0;row<rows;row++) {
      let mean=0; for(let col=0;col<width;col++) mean+=x[row*width+col];
      mean/=width; let variance=0;
      for(let col=0;col<width;col++){const d=x[row*width+col]-mean;variance+=d*d;}
      variance/=width; const inv=1/Math.sqrt(variance+epsilon);
      for(let col=0;col<width;col++) out[row*width+col]=(x[row*width+col]-mean)*inv*gamma[col]+beta[col];
    }
    return out;
  }
  function erfApprox(value) {
    const sign=value>=0?1:-1,a=Math.abs(value),t=1/(1+0.3275911*a);
    const poly=((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592);
    return sign*(1-poly*t*Math.exp(-a*a));
  }
  function gelu(x) {
    const out=new Float32Array(x.length);
    for(let i=0;i<x.length;i++) out[i]=0.5*x[i]*(1+erfApprox(x[i]*0.7071067811865476));
    return out;
  }
  function residual(a,b) {
    if(a.length!==b.length) throw new RangeError("residual inputs must have equal lengths");
    const out=new Float32Array(a.length); for(let i=0;i<a.length;i++) out[i]=a[i]+b[i]; return out;
  }
  function causalAttention(qkv,sequence,width,heads) {
    const hd=width/heads,out=new Float32Array(sequence*width),scale=1/Math.sqrt(hd);
    for(let row=0;row<sequence;row++) for(let head=0;head<heads;head++) {
      const scores=new Float32Array(row+1); let max=-Infinity;
      for(let key=0;key<=row;key++) {
        let dot=0;
        for(let d=0;d<hd;d++) dot+=qkv[row*3*width+head*hd+d]*qkv[key*3*width+width+head*hd+d];
        scores[key]=dot*scale; max=Math.max(max,scores[key]);
      }
      let denom=0; for(let key=0;key<=row;key++){scores[key]=Math.exp(scores[key]-max);denom+=scores[key];}
      for(let d=0;d<hd;d++) {
        let total=0;
        for(let key=0;key<=row;key++) total+=(scores[key]/denom)*qkv[key*3*width+2*width+head*hd+d];
        out[row*width+head*hd+d]=total;
      }
    }
    return out;
  }
  function embedTokens(f) {
    const c=f.config,out=new Float32Array(c.sequence*c.width);
    for(let row=0;row<c.sequence;row++) for(let col=0;col<c.width;col++) {
      const i=row*c.width+col; out[i]=f.tokenEmbedding[f.tokenIds[row]*c.width+col]+f.positionEmbedding[i];
    }
    return out;
  }
  function runCpuReference(f) {
    const c=f.config,stages={}; let x=embedTokens(f); stages.embedding=x;
    for(let layer=0;layer<c.layers;layer++) {
      const b=f.blocks[layer],p="block"+layer+".";
      const norm1=layerNorm(x,b.ln1Gamma,b.ln1Beta,c.sequence,c.width); stages[p+"layerNorm1"]=norm1;
      const qkv=linear(norm1,b.qkvWeight,b.qkvBias,c.sequence,c.width,3*c.width); stages[p+"qkvProjection"]=qkv;
      const attn=causalAttention(qkv,c.sequence,c.width,c.heads); stages[p+"causalAttention"]=attn;
      const projection=linear(attn,b.attentionWeight,b.attentionBias,c.sequence,c.width,c.width); stages[p+"attentionProjection"]=projection;
      const residual1=residual(x,projection); stages[p+"residual1"]=residual1;
      const norm2=layerNorm(residual1,b.ln2Gamma,b.ln2Beta,c.sequence,c.width); stages[p+"layerNorm2"]=norm2;
      const up=linear(norm2,b.ffnUpWeight,b.ffnUpBias,c.sequence,c.width,c.hidden); stages[p+"ffnUp"]=up;
      const activation=gelu(up); stages[p+"gelu"]=activation;
      const down=linear(activation,b.ffnDownWeight,b.ffnDownBias,c.sequence,c.hidden,c.width); stages[p+"ffnDown"]=down;
      x=residual(residual1,down); stages[p+"finalResidual"]=x;
    }
    const finalNorm=layerNorm(x,f.finalGamma,f.finalBeta,c.sequence,c.width); stages.finalNorm=finalNorm;
    const logits=new Float32Array(c.sequence*c.vocab);
    for(let row=0;row<c.sequence;row++) for(let token=0;token<c.vocab;token++) {
      let sum=0;
      for(let d=0;d<c.width;d++) sum+=finalNorm[row*c.width+d]*f.tokenEmbedding[token*c.width+d];
      logits[row*c.vocab+token]=sum;
    }
    stages.logits=logits;
    const nextTokenIds=new Uint32Array(c.sequence);
    for(let row=0;row<c.sequence;row++) {
      let best=0;
      for(let token=1;token<c.vocab;token++) if(logits[row*c.vocab+token]>logits[row*c.vocab+best]) best=token;
      nextTokenIds[row]=best;
    }
    return {stages,logits,nextTokenIds};
  }
  function compareArrays(actual,expected,atol,rtol) {
    if(!actual||!expected||actual.length!==expected.length) return {passed:false,mismatches:-1,reason:"array length mismatch"};
    let maxAbs=0,maxRel=0,mismatches=0;
    for(let i=0;i<actual.length;i++) {
      const abs=Math.abs(actual[i]-expected[i]),rel=abs/Math.max(Math.abs(expected[i]),1e-8);
      maxAbs=Math.max(maxAbs,abs);maxRel=Math.max(maxRel,rel);
      if(!Number.isFinite(actual[i])||abs>atol+rtol*Math.abs(expected[i])) mismatches++;
    }
    return {passed:mismatches===0,maxAbsoluteError:Number(maxAbs.toPrecision(6)),maxRelativeError:Number(maxRel.toPrecision(6)),mismatches,tolerance:{absolute:atol,relative:rtol}};
  }

  function createShaders() {
    const norm=[
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> x:array<f32>;",
      "@group(0) @binding(1) var<storage,read> gamma:array<f32>;",
      "@group(0) @binding(2) var<storage,read> beta:array<f32>;",
      "@group(0) @binding(3) var<storage,read_write> y:array<f32>;",
      "@group(0) @binding(4) var<uniform> p:P;",
      "@compute @workgroup_size(1) fn main(@builtin(global_invocation_id) gid:vec3<u32>){",
      "let row=gid.x;if(row>=p.dims.x){return;}let width=p.dims.y;var mean=0.0;",
      "for(var c=0u;c<width;c=c+1u){mean=mean+x[row*width+c];}mean=mean/f32(width);",
      "var variance=0.0;for(var c=0u;c<width;c=c+1u){let d=x[row*width+c]-mean;variance=variance+d*d;}",
      "variance=variance/f32(width);let inv=inverseSqrt(variance+0.00001);",
      "for(var c=0u;c<width;c=c+1u){y[row*width+c]=(x[row*width+c]-mean)*inv*gamma[c]+beta[c];}}"
    ].join("\n");
    const linearShader=[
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
    const attention=[
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> qkv:array<f32>;",
      "@group(0) @binding(1) var<storage,read_write> out:array<f32>;",
      "@group(0) @binding(2) var<uniform> p:P;",
      "@compute @workgroup_size(8,8,1) fn main(@builtin(global_invocation_id) gid:vec3<u32>){",
      "let row=gid.y;let col=gid.x;let seq=p.dims.x;let width=p.dims.y;let heads=p.dims.z;let hd=p.dims.w;",
      "if(row>=seq||col>=width){return;}let head=col/hd;let d=col%hd;let scale=inverseSqrt(f32(hd));",
      "var maxScore=-3.402823e38;",
      "for(var key=0u;key<=row;key=key+1u){var dotValue=0.0;for(var t=0u;t<hd;t=t+1u){dotValue=dotValue+qkv[row*3u*width+head*hd+t]*qkv[key*3u*width+width+head*hd+t];}maxScore=max(maxScore,dotValue*scale);}",
      "var denom=0.0;var weighted=0.0;",
      "for(var key=0u;key<=row;key=key+1u){var dotValue=0.0;for(var t=0u;t<hd;t=t+1u){dotValue=dotValue+qkv[row*3u*width+head*hd+t]*qkv[key*3u*width+width+head*hd+t];}let weight=exp(dotValue*scale-maxScore);denom=denom+weight;weighted=weighted+weight*qkv[key*3u*width+2u*width+head*hd+d];}",
      "out[row*width+col]=weighted/denom;}"
    ].join("\n");
    const residualShader=[
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> a:array<f32>;",
      "@group(0) @binding(1) var<storage,read> b:array<f32>;",
      "@group(0) @binding(2) var<storage,read_write> out:array<f32>;",
      "@group(0) @binding(3) var<uniform> p:P;",
      "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){let i=gid.x;if(i<p.dims.x){out[i]=a[i]+b[i];}}"
    ].join("\n");
    const geluShader=[
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> x:array<f32>;",
      "@group(0) @binding(1) var<storage,read_write> y:array<f32>;",
      "@group(0) @binding(2) var<uniform> p:P;",
      "fn erfApprox(v:f32)->f32{let signValue=select(-1.0,1.0,v>=0.0);let a=abs(v);let t=1.0/(1.0+0.3275911*a);",
      "let poly=(((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592;",
      "return signValue*(1.0-poly*t*exp(-a*a));}",
      "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){let i=gid.x;if(i<p.dims.x){let v=x[i];y[i]=0.5*v*(1.0+erfApprox(v*0.70710678118));}}"
    ].join("\n");
    const embedding=[
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> ids:array<u32>;",
      "@group(0) @binding(1) var<storage,read> tok:array<f32>;",
      "@group(0) @binding(2) var<storage,read> pos:array<f32>;",
      "@group(0) @binding(3) var<storage,read_write> out:array<f32>;",
      "@group(0) @binding(4) var<uniform> p:P;",
      "@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) gid:vec3<u32>){let i=gid.x;let total=p.dims.x*p.dims.y;if(i>=total){return;}let row=i/p.dims.y;let col=i%p.dims.y;out[i]=tok[ids[row]*p.dims.y+col]+pos[i];}"
    ].join("\n");
    const logits=[
      "struct P{dims:vec4<u32>,};",
      "@group(0) @binding(0) var<storage,read> hidden:array<f32>;",
      "@group(0) @binding(1) var<storage,read> tied:array<f32>;",
      "@group(0) @binding(2) var<storage,read_write> out:array<f32>;",
      "@group(0) @binding(3) var<uniform> p:P;",
      "@compute @workgroup_size(8,8,1) fn main(@builtin(global_invocation_id) gid:vec3<u32>){let row=gid.y;let token=gid.x;let seq=p.dims.x;let vocab=p.dims.y;let width=p.dims.z;if(row>=seq||token>=vocab){return;}var sum=0.0;for(var d=0u;d<width;d=d+1u){sum=sum+hidden[row*width+d]*tied[token*width+d];}out[row*vocab+token]=sum;}"
    ].join("\n");
    return {norm,linear:linearShader,attention,residual:residualShader,gelu:geluShader,embedding,logits};
  }

  function upload(device,data,buffers) {
    const b=device.createBuffer({size:Math.max(4,data.byteLength),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
    device.queue.writeBuffer(b,0,data);buffers.push(b);return b;
  }
  function output(device,bytes,buffers) {
    const b=device.createBuffer({size:Math.max(4,bytes),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    buffers.push(b);return b;
  }
  function uniform(device,dims,buffers) {
    const b=device.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    device.queue.writeBuffer(b,0,new Uint32Array(dims));buffers.push(b);return b;
  }
  async function pipeline(device,code,label) {
    const mod=device.createShaderModule({code,label});
    if(typeof mod.getCompilationInfo==="function") {
      const info=await mod.getCompilationInfo(),errors=info.messages.filter(x=>x.type==="error");
      if(errors.length) throw new Error(label+": "+errors.map(x=>x.message).join(" | "));
    }
    device.pushErrorScope("validation");
    let result=null,thrown=null;
    try { result=device.createComputePipeline({layout:"auto",compute:{module:mod,entryPoint:"main"},label}); }
    catch(e){thrown=e;}
    const validation=await device.popErrorScope();
    if(thrown) throw thrown;
    if(validation) throw new Error(label+": "+validation.message);
    return result;
  }
  function addDispatch(device,encoder,pipe,entries,wx,wy,source,bytes,buffers,captures,name,expected) {
    const group=device.createBindGroup({layout:pipe.getBindGroupLayout(0),entries});
    const pass=encoder.beginComputePass();pass.setPipeline(pipe);pass.setBindGroup(0,group);
    pass.dispatchWorkgroups(wx,wy||1,1);pass.end();
    const staging=device.createBuffer({size:Math.max(4,bytes),usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    buffers.push(staging);encoder.copyBufferToBuffer(source,0,staging,0,bytes);
    captures.push({name,staging,bytes,expected});
  }

  async function runGpuDecoder(device,f,cpu) {
    const c=f.config,buffers=[],captures=[],shaders=createShaders(),pipes={};
    const setupStart=performance.now();
    for(const [key,code] of Object.entries(shaders)) pipes[key]=await pipeline(device,code,"zerochi-decoder-"+key);
    const idsB=upload(device,f.tokenIds,buffers),tokenB=upload(device,f.tokenEmbedding,buffers),positionB=upload(device,f.positionEmbedding,buffers);
    const embeddingB=output(device,c.sequence*c.width*4,buffers),pEmbedding=uniform(device,[c.sequence,c.width,0,0],buffers);
    const encoder=device.createCommandEncoder({label:"zerochi-full-decoder-forward"});
    addDispatch(device,encoder,pipes.embedding,[
      {binding:0,resource:{buffer:idsB}},{binding:1,resource:{buffer:tokenB}},{binding:2,resource:{buffer:positionB}},
      {binding:3,resource:{buffer:embeddingB}},{binding:4,resource:{buffer:pEmbedding}}
    ],Math.ceil(c.sequence*c.width/64),1,embeddingB,embeddingB.size,buffers,captures,"embedding",cpu.stages.embedding);
    let current=embeddingB;
    for(let layer=0;layer<c.layers;layer++) {
      const b=f.blocks[layer],pre="block"+layer+".";
      const lg1=upload(device,b.ln1Gamma,buffers),lb1=upload(device,b.ln1Beta,buffers);
      const qw=upload(device,b.qkvWeight,buffers),qb=upload(device,b.qkvBias,buffers);
      const aw=upload(device,b.attentionWeight,buffers),ab=upload(device,b.attentionBias,buffers);
      const lg2=upload(device,b.ln2Gamma,buffers),lb2=upload(device,b.ln2Beta,buffers);
      const uw=upload(device,b.ffnUpWeight,buffers),ub=upload(device,b.ffnUpBias,buffers);
      const dw=upload(device,b.ffnDownWeight,buffers),db=upload(device,b.ffnDownBias,buffers);
      const n1=output(device,c.sequence*c.width*4,buffers),q=output(device,c.sequence*3*c.width*4,buffers);
      const at=output(device,c.sequence*c.width*4,buffers),pr=output(device,c.sequence*c.width*4,buffers);
      const r1=output(device,c.sequence*c.width*4,buffers),n2=output(device,c.sequence*c.width*4,buffers);
      const up=output(device,c.sequence*c.hidden*4,buffers),ge=output(device,c.sequence*c.hidden*4,buffers);
      const down=output(device,c.sequence*c.width*4,buffers),fin=output(device,c.sequence*c.width*4,buffers);
      const pN=uniform(device,[c.sequence,c.width,0,0],buffers),pQ=uniform(device,[c.sequence,3*c.width,c.width,0],buffers);
      const pA=uniform(device,[c.sequence,c.width,c.heads,c.width/c.heads],buffers),pP=uniform(device,[c.sequence,c.width,c.width,0],buffers);
      const pR=uniform(device,[c.sequence*c.width,0,0,0],buffers),pU=uniform(device,[c.sequence,c.hidden,c.width,0],buffers);
      const pG=uniform(device,[c.sequence*c.hidden,0,0,0],buffers),pD=uniform(device,[c.sequence,c.width,c.hidden,0],buffers);
      const add=(kind,entries,wx,wy,out,name)=>addDispatch(device,encoder,pipes[kind],entries,wx,wy,out,out.size,buffers,captures,pre+name,cpu.stages[pre+name]);
      add("norm",[{binding:0,resource:{buffer:current}},{binding:1,resource:{buffer:lg1}},{binding:2,resource:{buffer:lb1}},{binding:3,resource:{buffer:n1}},{binding:4,resource:{buffer:pN}}],c.sequence,1,n1,"layerNorm1");
      add("linear",[{binding:0,resource:{buffer:n1}},{binding:1,resource:{buffer:qw}},{binding:2,resource:{buffer:qb}},{binding:3,resource:{buffer:q}},{binding:4,resource:{buffer:pQ}}],Math.ceil(3*c.width/8),Math.ceil(c.sequence/8),q,"qkvProjection");
      add("attention",[{binding:0,resource:{buffer:q}},{binding:1,resource:{buffer:at}},{binding:2,resource:{buffer:pA}}],Math.ceil(c.width/8),Math.ceil(c.sequence/8),at,"causalAttention");
      add("linear",[{binding:0,resource:{buffer:at}},{binding:1,resource:{buffer:aw}},{binding:2,resource:{buffer:ab}},{binding:3,resource:{buffer:pr}},{binding:4,resource:{buffer:pP}}],Math.ceil(c.width/8),Math.ceil(c.sequence/8),pr,"attentionProjection");
      add("residual",[{binding:0,resource:{buffer:current}},{binding:1,resource:{buffer:pr}},{binding:2,resource:{buffer:r1}},{binding:3,resource:{buffer:pR}}],Math.ceil(c.sequence*c.width/64),1,r1,"residual1");
      add("norm",[{binding:0,resource:{buffer:r1}},{binding:1,resource:{buffer:lg2}},{binding:2,resource:{buffer:lb2}},{binding:3,resource:{buffer:n2}},{binding:4,resource:{buffer:pN}}],c.sequence,1,n2,"layerNorm2");
      add("linear",[{binding:0,resource:{buffer:n2}},{binding:1,resource:{buffer:uw}},{binding:2,resource:{buffer:ub}},{binding:3,resource:{buffer:up}},{binding:4,resource:{buffer:pU}}],Math.ceil(c.hidden/8),Math.ceil(c.sequence/8),up,"ffnUp");
      add("gelu",[{binding:0,resource:{buffer:up}},{binding:1,resource:{buffer:ge}},{binding:2,resource:{buffer:pG}}],Math.ceil(c.sequence*c.hidden/64),1,ge,"gelu");
      add("linear",[{binding:0,resource:{buffer:ge}},{binding:1,resource:{buffer:dw}},{binding:2,resource:{buffer:db}},{binding:3,resource:{buffer:down}},{binding:4,resource:{buffer:pD}}],Math.ceil(c.width/8),Math.ceil(c.sequence/8),down,"ffnDown");
      add("residual",[{binding:0,resource:{buffer:r1}},{binding:1,resource:{buffer:down}},{binding:2,resource:{buffer:fin}},{binding:3,resource:{buffer:pR}}],Math.ceil(c.sequence*c.width/64),1,fin,"finalResidual");
      current=fin;
    }
    const finalGamma=upload(device,f.finalGamma,buffers),finalBeta=upload(device,f.finalBeta,buffers);
    const finalNorm=output(device,c.sequence*c.width*4,buffers),pFinal=uniform(device,[c.sequence,c.width,0,0],buffers);
    addDispatch(device,encoder,pipes.norm,[
      {binding:0,resource:{buffer:current}},{binding:1,resource:{buffer:finalGamma}},{binding:2,resource:{buffer:finalBeta}},
      {binding:3,resource:{buffer:finalNorm}},{binding:4,resource:{buffer:pFinal}}
    ],c.sequence,1,finalNorm,finalNorm.size,buffers,captures,"finalNorm",cpu.stages.finalNorm);
    const logits=output(device,c.sequence*c.vocab*4,buffers),pLogits=uniform(device,[c.sequence,c.vocab,c.width,0],buffers);
    addDispatch(device,encoder,pipes.logits,[
      {binding:0,resource:{buffer:finalNorm}},{binding:1,resource:{buffer:tokenB}},
      {binding:2,resource:{buffer:logits}},{binding:3,resource:{buffer:pLogits}}
    ],Math.ceil(c.vocab/8),Math.ceil(c.sequence/8),logits,logits.size,buffers,captures,"logits",cpu.stages.logits);
    const setupMs=Math.round(performance.now()-setupStart),dispatchStart=performance.now();
    device.queue.submit([encoder.finish()]);await device.queue.onSubmittedWorkDone();
    const dispatchWallMs=Math.round(performance.now()-dispatchStart),readStart=performance.now(),stageResults={};
    let gpuLogits=null;
    try {
      for(const item of captures) {
        await item.staging.mapAsync(GPUMapMode.READ);
        const data=item.staging.getMappedRange().slice(0);item.staging.unmap();
        const actual=new Float32Array(data);
        if(item.name==="logits") gpuLogits=actual;
        stageResults[item.name]=compareArrays(actual,item.expected,0.005,0.005);
      }
    } finally {
      for(const item of captures) try{item.staging.destroy();}catch(_){}
    }
    const readbackMs=Math.round(performance.now()-readStart);
    const gpuNextTokenIds=new Uint32Array(c.sequence);
    for(let row=0;row<c.sequence;row++) {
      let best=0;
      for(let token=1;token<c.vocab;token++) if(gpuLogits[row*c.vocab+token]>gpuLogits[row*c.vocab+best]) best=token;
      gpuNextTokenIds[row]=best;
    }
    let tokenIdMismatches=0;
    for(let row=0;row<c.sequence;row++) if(gpuNextTokenIds[row]!==cpu.nextTokenIds[row]) tokenIdMismatches++;
    const finalCompare=stageResults.logits;
    const passed=Object.keys(stageResults).length===captures.length&&Object.values(stageResults).every(x=>x.passed===true)&&Boolean(finalCompare&&finalCompare.passed)&&tokenIdMismatches===0;
    return {
      passed,status:passed?"passed":"failed",architecture:"multi-block decoder-only Transformer forward; eval mode; tied token embedding/output head; no dropout",
      shape:c,checkedStages:Object.keys(stageResults),stageCount:Object.keys(stageResults).length,expectedStageCount:1+c.layers*10+2,
      stageResults,tokenIdMismatches,cpuNextTokenIds:Array.from(cpu.nextTokenIds),gpuNextTokenIds:Array.from(gpuNextTokenIds),cpuLogitsElements:cpu.logits.length,
      timingMs:{pipelineAndSetup:setupMs,gpuDispatchWall:dispatchWallMs,readback:readbackMs}
    };
  }

  function validateFixture(fixture) {
    if (!fixture || !fixture.config || !fixture.tokenIds) throw new TypeError("A complete decoder fixture is required");
    const tokenIds = fixture.tokenIds instanceof Uint32Array ? fixture.tokenIds : Uint32Array.from(fixture.tokenIds);
    const c = assertConfig({ ...fixture.config, sequence: tokenIds.length });
    if (fixture.config.sequence !== undefined && fixture.config.sequence !== tokenIds.length) {
      throw new RangeError("fixture.config.sequence must match tokenIds.length");
    }
    if (!Array.isArray(fixture.blocks) || fixture.blocks.length !== c.layers) {
      throw new RangeError("fixture block count does not match config.layers");
    }
    const check = (name, value, length) => {
      if (!(value instanceof Float32Array) || value.length !== length) {
        throw new RangeError(name + " must be Float32Array(" + length + ")");
      }
      for (let i = 0; i < value.length; i++) {
        if (!Number.isFinite(value[i])) throw new RangeError(name + " contains a non-finite value");
      }
    };
    for (let i = 0; i < tokenIds.length; i++) {
      if (tokenIds[i] >= c.vocab) throw new RangeError("token ID is outside the configured vocabulary");
    }
    check("tokenEmbedding", fixture.tokenEmbedding, c.vocab * c.width);
    check("positionEmbedding", fixture.positionEmbedding, c.maxSequence * c.width);
    check("finalGamma", fixture.finalGamma, c.width);
    check("finalBeta", fixture.finalBeta, c.width);
    fixture.blocks.forEach((block, layer) => {
      const p = "blocks[" + layer + "].";
      check(p + "ln1Gamma", block.ln1Gamma, c.width);
      check(p + "ln1Beta", block.ln1Beta, c.width);
      check(p + "qkvWeight", block.qkvWeight, c.width * 3 * c.width);
      check(p + "qkvBias", block.qkvBias, 3 * c.width);
      check(p + "attentionWeight", block.attentionWeight, c.width * c.width);
      check(p + "attentionBias", block.attentionBias, c.width);
      check(p + "ln2Gamma", block.ln2Gamma, c.width);
      check(p + "ln2Beta", block.ln2Beta, c.width);
      check(p + "ffnUpWeight", block.ffnUpWeight, c.width * c.hidden);
      check(p + "ffnUpBias", block.ffnUpBias, c.hidden);
      check(p + "ffnDownWeight", block.ffnDownWeight, c.hidden * c.width);
      check(p + "ffnDownBias", block.ffnDownBias, c.width);
    });
    return { ...fixture, config: c, tokenIds };
  }

  async function runFullDecoderForward(options) {
    if(typeof navigator==="undefined"||!navigator.gpu) return {status:"unsupported",passed:false,error:"navigator.gpu is unavailable"};
    const fixture=options&&options.fixture?validateFixture(options.fixture):createSyntheticFixture(options&&options.config),cpuStart=performance.now(),cpu=runCpuReference(fixture);
    const cpuReferenceMs=Math.round(performance.now()-cpuStart);
    let adapter=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});
    if(!adapter) adapter=await navigator.gpu.requestAdapter();
    if(!adapter) return {status:"unsupported",passed:false,error:"requestAdapter returned null"};
    const device=await adapter.requestDevice();
    try {
      const result=await runGpuDecoder(device,fixture,cpu);
      const info=adapter.info||{};
      return {
        ...result,cpuReferenceMs,
        adapterInfo:{vendor:info.vendor||null,architecture:info.architecture||null,device:info.device||null},
        deviceLimits:{maxBufferSize:device.limits.maxBufferSize,maxStorageBufferBindingSize:device.limits.maxStorageBufferBindingSize,maxComputeInvocationsPerWorkgroup:device.limits.maxComputeInvocationsPerWorkgroup},
        note:options&&options.fixture?"Caller-supplied model tensors. This validates checkpoint-fed multi-block forward parity only; it does not establish trained-model quality or Japanese conversation.":"Deterministic synthetic weights only. This validates multi-block forward parity, not trained-model inference, backward/Adam, KV-cache decoding, or Japanese conversation quality."
      };
    } finally { device.destroy(); }
  }

  return {DEFAULT_CONFIG,assertConfig,createSyntheticFixture,validateFixture,runCpuReference,compareArrays,runFullDecoderForward};
});
