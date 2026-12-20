/* Zerochi WebGPU compute probe.
 * A real WGSL matrix multiply is executed in a DedicatedWorker. This is a
 * capability test, not model inference or training.
 */
"use strict";

const SHADER = [
  "struct Params {",
  "  dims: vec4<u32>,",
  "};",
  "@group(0) @binding(0) var<storage, read> matrixA: array<f32>;",
  "@group(0) @binding(1) var<storage, read> matrixB: array<f32>;",
  "@group(0) @binding(2) var<storage, read_write> matrixC: array<f32>;",
  "@group(0) @binding(3) var<uniform> params: Params;",
  "@compute @workgroup_size(8, 8, 1)",
  "fn main(@builtin(global_invocation_id) gid: vec3<u32>) {",
  "  let row = gid.y;",
  "  let col = gid.x;",
  "  let m = params.dims.x;",
  "  let n = params.dims.y;",
  "  let k = params.dims.z;",
  "  if (row >= m || col >= n) { return; }",
  "  var total = 0.0;",
  "  for (var inner = 0u; inner < k; inner = inner + 1u) {",
  "    total = total + matrixA[row * k + inner] * matrixB[inner * n + col];",
  "  }",
  "  matrixC[row * n + col] = total;",
  "}"
].join("\n");

function cpuMatmul(a, b, m, n, k) {
  const output = new Float32Array(m * n);
  for (let row = 0; row < m; row++) {
    for (let col = 0; col < n; col++) {
      let value = 0;
      for (let inner = 0; inner < k; inner++) {
        value += a[row * k + inner] * b[inner * n + col];
      }
      output[row * n + col] = value;
    }
  }
  return output;
}

function difference(actual, expected) {
  let maxAbsolute = 0;
  for (let i = 0; i < actual.length; i++) {
    maxAbsolute = Math.max(maxAbsolute, Math.abs(actual[i] - expected[i]));
  }
  return maxAbsolute;
}

async function runComputeProbe(environment) {
  if (!self.navigator || !self.navigator.gpu) {
    throw new Error("このDedicatedWorkerではnavigator.gpuを利用できません。");
  }

  const started = performance.now();
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error("WebGPU adapterを取得できませんでした。");

  const adapterInfo = {};
  try {
    const info = adapter.info || (adapter.requestAdapterInfo ? await adapter.requestAdapterInfo() : null);
    if (info) {
      for (const key of ["vendor", "architecture", "device", "description"]) {
        if (info[key]) adapterInfo[key] = info[key];
      }
    }
  } catch (_) {
    // Adapter-identifying information is optional and may be privacy-restricted.
  }

  const device = await adapter.requestDevice();
  device.lost.then(info => {
    // device.destroy() at the end intentionally resolves this promise too.
    // Report only unexpected loss, not our own normal cleanup.
    if (info && info.reason === "destroyed") return;
    self.postMessage({
      type: "device-lost",
      reason: info && info.reason ? info.reason : "unknown",
      message: info && info.message ? info.message : ""
    });
  });

  const m = 2;
  const n = 2;
  const k = 3;
  const a = new Float32Array([1, 2, 3, 4, 5, 6]);
  const b = new Float32Array([7, 8, 9, 10, 11, 12]);
  const expected = cpuMatmul(a, b, m, n, k);

  const shaderModule = device.createShaderModule({ code: SHADER });
  if (shaderModule.getCompilationInfo) {
    const compilation = await shaderModule.getCompilationInfo();
    const errors = compilation.messages.filter(item => item.type === "error");
    if (errors.length) {
      throw new Error("WGSL compile failed: " + errors.map(item => item.message).join(" | "));
    }
  }

  const pipeline = device.createComputePipeline({
    layout: "auto",
    compute: { module: shaderModule, entryPoint: "main" }
  });

  const inputA = device.createBuffer({
    size: a.byteLength,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST
  });
  const inputB = device.createBuffer({
    size: b.byteLength,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST
  });
  const output = device.createBuffer({
    size: expected.byteLength,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC
  });
  const readback = device.createBuffer({
    size: expected.byteLength,
    usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST
  });
  const params = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
  });

  device.queue.writeBuffer(inputA, 0, a);
  device.queue.writeBuffer(inputB, 0, b);
  device.queue.writeBuffer(params, 0, new Uint32Array([m, n, k, 0]));

  const bindGroup = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: inputA } },
      { binding: 1, resource: { buffer: inputB } },
      { binding: 2, resource: { buffer: output } },
      { binding: 3, resource: { buffer: params } }
    ]
  });

  const commandEncoder = device.createCommandEncoder();
  const pass = commandEncoder.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(0, bindGroup);
  pass.dispatchWorkgroups(Math.ceil(n / 8), Math.ceil(m / 8), 1);
  pass.end();
  commandEncoder.copyBufferToBuffer(output, 0, readback, 0, expected.byteLength);
  device.queue.submit([commandEncoder.finish()]);
  await device.queue.onSubmittedWorkDone();

  await readback.mapAsync(GPUMapMode.READ);
  const actual = new Float32Array(readback.getMappedRange().slice(0));
  readback.unmap();

  const maxAbsoluteError = difference(actual, expected);
  const passed = maxAbsoluteError < 0.0001;
  const elapsedMs = Number((performance.now() - started).toFixed(3));

  inputA.destroy();
  inputB.destroy();
  output.destroy();
  readback.destroy();
  params.destroy();
  device.destroy();

  return {
    passed,
    backend: "WebGPU compute shader (WGSL) in DedicatedWorker",
    environment: environment || {},
    workerWebGPUAvailable: true,
    adapterInfo,
    limits: {
      maxBufferSize: adapter.limits && adapter.limits.maxBufferSize,
      maxStorageBufferBindingSize: adapter.limits && adapter.limits.maxStorageBufferBindingSize,
      maxComputeWorkgroupSizeX: adapter.limits && adapter.limits.maxComputeWorkgroupSizeX
    },
    dimensions: { a: [m, k], b: [k, n], output: [m, n] },
    expected: Array.from(expected),
    actual: Array.from(actual),
    maxAbsoluteError,
    elapsedMs,
    note: "This only verifies a small GPU matrix multiply. It does not prove Transformer training or LLM-speed inference."
  };
}

self.onmessage = async event => {
  if (!event.data || event.data.type !== "run") return;
  try {
    const result = await runComputeProbe(event.data.environment);
    self.postMessage({ type: "result", result });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: String(error && error.message ? error.message : error),
      environment: event.data.environment || {},
      workerWebGPUAvailable: Boolean(self.navigator && self.navigator.gpu),
      stack: error && error.stack ? String(error.stack) : ""
    });
  }
};
