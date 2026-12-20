# WebGPU main-thread compute result — 2026-12-20

## Result

**PASS** — the user ran the standalone diagnostic page in iPhone Safari and returned the complete result below. This is the first confirmed real WGSL compute-shader execution in the target browser environment for this project.

```json
{
  "passed": true,
  "backend": "WebGPU compute shader (WGSL), Safari main thread",
  "environment": {
    "userAgent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Mobile/15E148 Safari/604.1",
    "secureContext": true,
    "mainThreadWebGPUAvailable": true,
    "crossOriginIsolated": false,
    "hardwareConcurrency": 4
  },
  "adapterInfo": {
    "vendor": "apple",
    "architecture": "apple",
    "device": "apple",
    "description": "apple"
  },
  "limits": {
    "maxBufferSize": 1073741824,
    "maxStorageBufferBindingSize": 1073741824,
    "maxComputeWorkgroupSizeX": 1024
  },
  "dimensions": {
    "a": [2, 3],
    "b": [3, 2],
    "output": [2, 2]
  },
  "expected": [58, 64, 139, 154],
  "actual": [58, 64, 139, 154],
  "maxAbsoluteError": 0,
  "elapsedMs": 212,
  "note": "A small real GPU matrix multiply passed. This does not yet test Transformer training."
}
```

## What this establishes

- Safari's main thread exposed WebGPU in a secure context.
- An Apple GPU adapter was obtained.
- A WGSL compute shader performed a 2×3 by 3×2 matrix multiplication.
- The GPU output was copied/read back and exactly matched the CPU expected values: `[58, 64, 139, 154]`.
- Maximum absolute error was 0.
- The test succeeded while `crossOriginIsolated` was false; it did not depend on SharedArrayBuffer or cross-origin isolation.
- This validates the basic WebGPU compute and readback path on the user's target iPhone Safari environment.

## What this does not establish

- It is not a Transformer forward pass, backpropagation, optimizer step, training run, or LLM inference.
- It does not establish useful throughput or a speedup over CPU.
- The reported 212 ms is the diagnostic's end-to-end elapsed time for this tiny first probe; it must not be interpreted as the isolated matrix-multiplication time. Adapter acquisition, shader/pipeline setup, buffer work and readback can dominate such a small case.
- It does not validate WebGPU in a DedicatedWorker. This successful test intentionally used the Safari main thread.
- It does not establish sustained performance, memory pressure, thermal behavior, battery cost, or background execution behavior.

## Next engineering gates

1. Extend the compute benchmark to larger matrices (for example 64×64 and 256×256), repeat runs after warm-up, and compare GPU results against a CPU reference. Record separate setup and execution timings where possible, plus median and p95.
2. Implement and test the minimal tensor primitives needed by the project-owned decoder: matrix multiplication, vector/bias operations, activation, normalization, and softmax. Keep all weight initialization from scratch.
3. Add a small deterministic forward-pass parity test against the Python reference before attempting GPU backpropagation.
4. Only after numerical parity, implement gradient/optimizer kernels and measure whether on-device training is practical.
5. Keep the first GPU path on the main thread until a separate Worker test proves support and reliability; do not assume Worker support from this result.

## Data and production safety

This was a compute-only test. No chat content, model weights, private memories, production Trial Zero database, encryption keys, or production PWA files were read or modified. The isolated research branch remains the target for follow-up work.
