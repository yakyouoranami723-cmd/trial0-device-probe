# Trial Zero Core v0.9.1 — 検査記録（2026-12-15）

## 出自・保全

- 基準版: Core v0.9.0 / trial0-zerochi-core-v090.html
- 追加版: trial0-zerochi-core-v091.html
- 作業ブランチ: work/zerochi-core-v090-integration-20261205
- Pages公開元ブランチ: trial0-v0.2.1-diagnostics
- 元v0.9.0 HTMLのGit blob SHA: a6b93cc6d34ac0e287bb859d291d36bd24279f9e。元ファイルは変更せず残した。
- v0.9.1はv0.9.0から派生。main / Pages公開元 / index / sw / manifest / 既存キャッシュは未変更。

## 原本の照合

Libraryの trial0-zerochi-core-v090.zip をmaterializeし、ZIP内部を直接確認した。

- ZIP内ファイル: trial0-zerochi-core-v090.html (44,056 B), Zerochi.glb (2,193,252 B), README-JA-v090.md (6,199 B)
- ZIP内HTMLのGit blob SHAは作業ブランチの既存v0.9.0 HTMLと一致。
- ZIP内GLB SHA-256: bc3c237f9384c449a17c3683bcec60b0aa2c4e96205806e76cd6ee2272a08021
- 別のLibrary単体GLBも同じサイズ・同じSHA-256。
- GLB header: glTF 2.0、宣言length 2,193,252 Bと実サイズ一致。
- チャンク: JSON 41,564 B / BIN 2,151,660 B。
- JSON: 13 meshes / 1 skin / 27 joints / animations Float, Swim, Greet。

## v0.9.1の変更

- missing local AES-GCM key + existing encrypted turn/memory rowsを検知した場合、key生成より前にfail-closed。古いデータを新しいkeyで上書き不能なまま停止。
- diagnostic logをlocalStorageに最大55件保存。許可リスト方式で、会話本文・生成回答・記憶本文・パスフレーズを取り込まない。
- IndexedDB transaction error / abortをreject。
- IndexedDB versionchange時に接続をclose。
- モデルロードのcache check / engine init / load failure段階をログに追加。
- window error / unhandled rejection / pagehideを記録。
- PWA識別子、期待ID、DB名、モデルcache key、135M WASM、2 generation cap、手動復旧の動作は維持。

## 自動検査の境界

- v0.9.0の静的検査: Node --check; HTML IDs 45個・重複なし; literal $() refs 41個・missing 0; import map JSON valid; GLB header/length/JSON/mesh/joint/animation/hash checks pass。
- v0.9.1はGitHub Actionsの Verify Zerochi Core v0.9.1 で inline JS syntax / DOM refs / safety invariantsを検証する。
- iPhone実機 / PWA / IndexedDB / CryptoKey / WASM推論 / Three.js表示 / FPSは未確認。
- Pages公開元への本番ファイル配置は未実施。v0.9.1 HTMLとGLBは同時に配置する必要がある。この接続ではGLB原本をファイルとして直接渡すバイナリアップロード経路が使えず、GLB追加は本人のGitHub操作待ち。


## v0.9.1 GitHub Actions（2026-12-15）

- Workflow: Verify Zerochi Core v0.9.1
- Run #4: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49445280055
- Commit: `faaff2a08d9249b410e27123b8cbc0053a4ffa05`
- Result: **SUCCESS / 9 tests passed / 0 failed**
- Verified: inline JavaScript parse (without app execution), import map JSON, unique DOM IDs and literal reference resolution, installed-PWA identity gate, fail-closed missing-key recovery, local bounded diagnostic persistence and event allowlist, cached-model-only loading, two-generation limit, and exclusion of chat/memory contents from diagnostics.
- This is static/regression verification in GitHub Actions. It does **not** verify iPhone Safari, IndexedDB persistence, WebCrypto key reloading, WASM inference, Three.js/GLB rendering, or performance.
- Earlier CI failures #1–#3 were test harness issues (bad regex escaping and an assertion checking UI copy in the script rather than HTML); those were fixed. They did not indicate failure of the v0.9.1 runtime.
