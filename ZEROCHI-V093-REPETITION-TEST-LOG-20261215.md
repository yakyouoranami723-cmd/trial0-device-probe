# Zerochi v0.9.3 repetition-control test — work log (2026-12-15)

## Purpose
Investigate the v0.9.2 on-device result where the user message "サメってかっこいいよね" produced repeated question marks after several seconds. Keep the prior candidate intact and change only generation-time repetition controls.

## Evidence from v0.9.2 source
- The generation call used greedy decoding: `do_sample:false`.
- It did not explicitly set `repetition_penalty` or `no_repeat_ngram_size`; defaults therefore applied.
- The user observed repeated question marks. This is consistent with a repetition loop but does not prove the cause.
- Transformers.js documentation exposes both controls as generation parameters. See:
  - https://huggingface.co/docs/transformers.js/api/generation/configuration_utils
  - https://huggingface.co/docs/transformers.js/en/api/pipelines

## Candidate changes
- New file: `trial0-zerochi-core-v093-repeat-test.html`.
- Isolated branch: `work/zerochi-v093-repetition-test-20261215`.
- Changes from v0.9.2:
  1. Add `repetition_penalty: 1.15`.
  2. Add `no_repeat_ngram_size: 3`.
  3. Keep greedy decoding, Japanese system prompt, and 40-token limit unchanged.
  4. Use a separate diagnostics localStorage key so this test cannot overwrite v0.9.2 diagnostic history.
- Preserved the same IndexedDB database, individual ID gate, model ID, WASM/q4f16 profile, model cache key, two-generation limit, cache preflight, fail-closed behavior, backup/restore, and GLB path.
- No model weights or existing caches are changed. v0.9.1 and v0.9.2 files remain untouched.

## Limits
- Repetition controls may reduce repeated tokens but cannot improve the model's underlying Japanese knowledge.
- The 135M model remains small and English-centric.
- Source checks and CI do not prove iPhone runtime behavior.
- No automatic retry or automatic model download is introduced.

## Next device test
Open this page inside the existing Home Screen PWA using its same-PWA navigation field. Confirm the individual ID is unchanged and the model cache reports 5/5 before starting inference. Then send one short message and record the exact answer and generation time. If ID or cache differs, stop without starting the model.


## Publication and verification
- Candidate-specific GitHub Actions run #1 completed successfully: 10 tests passed.
  - https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49523949483
- Published the candidate as a separate page on `trial0-v0.2.1-diagnostics`.
- Service Worker shell cache advanced from `trial0-phase0-shell-v08` to `trial0-phase0-shell-v09`; v0.9.3 was added to the shell list. Prior shell caches remain preserved.
- The top-level index includes a v0.9.3 test link.
- GitHub Pages deployment run #41 completed successfully:
  - https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49524034954
- Published URL:
  `https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-zerochi-core-v093-repeat-test.html`
- Re-fetched the published page, Service Worker, and index from the Pages branch and verified the v0.9.3 file, generation options, v09 shell cache, and navigation link are present.
- The web preview tool returned an internal fetch error for the published URL; this does not change the successful Pages deployment result. The candidate was verified from the published branch and deployment run.
