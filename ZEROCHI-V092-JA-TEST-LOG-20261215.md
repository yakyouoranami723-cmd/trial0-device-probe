# Zerochi v0.9.2 Japanese response test — work log (2026-12-15)

## Purpose
Prepare a low-risk Japanese-response experiment after the user's first successful v0.9.1 iPhone inference. Preserve the proven v0.9.1 page and all existing local data/cache namespaces.

## User-observed v0.9.1 milestone
- User confirmed the Core reported 5/5 model files recognized and saved.
- User confirmed model startup succeeded and free-form chat returned a response.
- "こんにちは" was answered by the deterministic local greeting rule, not the LLM.
- "サメってかっこいいよね" was returned under the "ゼロち・端末内AI" label and is the first observed free-form local generation.
- The observed Japanese output was very short.

## Candidate changes
- New file: `trial0-zerochi-core-v092-ja-test.html`.
- Created on isolated branch: `work/zerochi-v092-ja-test-20261215`.
- Based on v0.9.1 with only these inference-facing changes:
  1. Prompt now asks the model to reply in concise, natural Japanese instead of English.
  2. `maxNewTokens` increased from 16 to 40 for a more useful answer-length test.
  3. Visible/version identifiers changed to v0.9.2 Japanese test candidate.
- Preserved:
  - IndexedDB name `trial0-zerochi-core-v090`
  - Existing individual marker and expected PWA ID
  - Model ID `onnx-community/SmolLM2-135M-Instruct-ONNX`
  - WASM / q4f16 profile
  - Cache namespace `trial0-smollm135-v060`
  - Two-generation-per-load limit
  - Cache preflight and fail-closed behavior
  - Encryption/backup/restore code and original GLB reference
- v0.9.1 source file was not modified.
- No model files were downloaded or replaced.

## Verification
- Isolated candidate test file: `tests/zerochi-v092-ja-test.test.mjs`.
- Isolated CI workflow: `.github/workflows/verify-zerochi-v092-ja-test.yml`.
- GitHub Actions Run #1: SUCCESS, 8 candidate-specific checks passed.
  - https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49521076059
- Published Pages branch: `trial0-v0.2.1-diagnostics`.
- Added the candidate HTML as a separate page; kept the v0.9.1 link.
- Updated Service Worker shell cache from v07 to v08 and added the candidate HTML to the shell precache list.
- Activation continues to preserve old shell caches; no cache deletion code was added.
- Added a separate home-page link labelled "ゼロちCore v0.9.2 日本語応答テスト（実験）".
- Manifest was not modified; verified blob SHA remains `28895fa519965bffd840bceee19abd5f1d58b6e3`.
- GitHub Pages deployment Run #40: SUCCESS.
  - https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49521287893
- Published candidate URL:
  `https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-zerochi-core-v092-ja-test.html`

## Important limitations
- This is still the same 135M English-centric model. Prompt changes do not make the model Japanese-native.
- 40 tokens may still truncate responses; speed and quality require iPhone measurement.
- Transformers.js is imported from jsDelivr. Model cache reuse is confirmed, but fully offline cold-start is not.
- Candidate source/static checks and Pages deployment do not constitute iPhone runtime validation.
- Candidate uses the same IndexedDB identity and model cache as v0.9.1 by design. It is an alternate test page for the same individual, not a new Zerochi identity.
- Do not replace v0.9.1 or move to a larger model based on this test alone.

## Next user operation
1. Close and reopen the existing Home Screen PWA using the same icon. Do not delete/reinstall it or clear site data.
2. Confirm the home page now shows the new v0.9.2 Japanese response test link.
3. Open that separate test page and confirm the same individual ID appears.
4. If the page identifies the same individual and shows the saved model cache, start the AI and send one short Japanese test message. Do not run more than two generations in that load.
5. Report the exact response and displayed generation time/status. If the ID or cache is not recognized, stop without changing data.
