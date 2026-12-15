# Trial Zero / ゼロち — context-window handoff
更新: 2026-12-15 (JST)
用途: コンテクストウィンドウが切り替わっても、作業・判断・保全条件を失わず再開するための引き継ぎ。これは現行状態をまとめた記録であり、古い停止記録より本書の「最新状態」を優先する。

## 1. プロジェクトの目的
- Trial Zero / ゼロちは、Light/Otoとはコードと個体アイデンティティを分けた個人パートナーAIの試作。
- 将来の共通プラットフォームに向け、端末ごとに個体AIを置きつつ、部活・スタッフ等の共有知識だけを共通化する構想。
- まずはiPhone 16 / iOS 26.6の既存Home Screen PWAと、Chromebook環境で作業。Windows/macOS/Xcodeを前提にしない。Reactは使わない。
- 無料・プライバシー重視。オンライン検索は必要時のみ。Firebaseは将来の内部認証やテキスト同期候補だが、現段階ではユーザー向け管理サイトや共有領域は未接続。
- 既存Light/Otoの記録をZerochiが編集・削除しない。将来の共有知識への追記も出典・確度・由来を保つ。個体記憶と共有知識を混ぜない。

## 2. リポジトリとブランチ
Repository: https://github.com/yakyouoranami723-cmd/trial0-device-probe
- 作業・監査ブランチ: `work/zerochi-core-v090-integration-20261205`
- Pages公開元: `trial0-v0.2.1-diagnostics`
- `main`: 別の古い状態。勝手に変更・mergeしない。
- Manifestの `id` / `start_url` / `scope` / `display` と既存Home Screen PWA識別子を維持する。
- 新しいホーム画面アイコンを作らない。公開中PWAのキャッシュや利用者データを削除しない。

## 3. 2026-12-15の最新確認
- Pages branch rootに本人が `Zerochi.glb` をアップロード済み。
- サイズ: 2,193,252 bytes。Git blob SHA-1: `615959a006ec4cc66f90081c21c0bff7bd40cd75`。
- 以前のLibrary/ZIP監査と同じGit blob。元バイナリの変換・再生成なし。
- GLB構造: glTF 2.0、全長header一致、Scene `Zerochi`、40 nodes、13 meshes、1 skin / 27 joints、animation `Float` / `Swim` / `Greet`。
- これは構造検証であり、Safariでの3D描画やFPS検証ではない。
- 作業ブランチでは同じblob SHAをルートへ追加し、`tests/zerochi-avatar-asset.test.mjs` にSHA-256・サイズ・GLB構造・Core参照の検査を追加。
- CIは `node --test tests/*.test.mjs`。GLB変更もCIが動くようworkflow path filterへ追加。

## 4. 現行Core v0.9.1
- File: `trial0-zerochi-core-v091.html`
- Transformers.js 4.3.2 / SmolLM2-135M-Instruct-ONNX / CPU-WASM q4f16。
- Model cacheを確認し、全必要ファイルがすでに端末内にある場合だけロード。Coreは起動時にモデルを新規ダウンロードしない。
- 一度の起動につき最大2回生成。短い試験用。日本語自由会話の品質を保証しない。
- 個体ID・会話・長期記憶はIndexedDB + AES-GCM。長期記憶は手動登録のみ。バックアップはPBKDF2-SHA256 + AES-256-GCM。モデル本体・端末CryptoKeyはバックアップに含まない。
- Coreは既存PWAの識別子・standalone gateを要求し、別origin/tabで勝手に新個体を作らない。
- Avatarは `./Zerochi.glb` をThree.js 0.160.1 GLTFLoaderで必要時だけ読み込む。AIロード中は3Dを表示しない。終了時にAnimationMixer/rendererをdisposeしWebGL contextを解放する。
- 診断ログは端末内localStorageに最大55件。許可リスト方式で会話本文・記憶本文・パスフレーズは記録しない。

## 5. PWA接続のステージ状態
作業branchには以下の案がある:
- `index.html`: 既存PWAの中にCoreとWebGPU診断への同一scopeリンク。
- `sw.js`: shell v07。旧shell cacheは削除せず残す。Core HTMLとno-download WebGPU診断HTMLはshell precache。GLBはinstall時にprecacheせず、初回取得成功時だけ専用cache `trial0-zerochi-assets-v01` に保存。model/runtime cacheに触れない。
- `manifest.webmanifest`: identity/scope変更なし。
- Pages branchにはGLBが存在するが、Core HTMLとv07/indexリンクはまだ未反映。mainも触っていない。

## 6. WebGPU / local LLM候補
- 現行Coreの推論はWASM CPU。WebGPUは未接続。
- Safari iOS 26のWebGPU API対応情報はあるが、iPhone 16でのadapter可否・モデルメモリ・安定性は未確認。
- `zerochi-webgpu-probe-v01.html` は独立・no-download・no-inferenceの診断ページ。明示操作でadapter/device/limitsだけ確認後、device.destroy。
- WebLLM Qwen2.5-1.5B等へCoreを置換しない。1.6GBのVRAM推定値は安全動作の保証ではない。まず実機probe、低メモリ候補、再現可能な比較を行う。
- CIの51件成功は静的検査に過ぎず、iPhone Safari/adapter/inferenceの成功ではない。

## 7. 保全・公開ルール
- 本番Pages branchは、asset-integrity CIが成功するまで変更しない。
- 成功後は、既存GLBを保ったままCore HTML + index.html + sw.jsを同一Git tree/commitで公開し、manifestは変更しない。
- 公開後、Pages build & deploymentのsuccessを確認する。
- その後、本人に同じ既存Home Screen PWAを開いて実機検証してもらう。Safariの通常タブや新規アイコンを使わせない。
- iPhone実機のバックアップ/復元テストは、最初は復元を押さず、backup previewまで。実データを危険にさらす操作はしない。
- 画面停止、WebContent終了、異常な発熱、メモリ警告などがあれば推論を停止。診断JSONを回収し、推測で再試行しない。

## 8. 次の作業順序
1. このcommitでGLB + asset test + context/work log + README/auditをwork branchへ保存。
2. GitHub ActionsでSHA-256・GLB testを含む全テスト成功を確認。
3. CIが成功したらPages branchへCore HTML/index/swを一体で反映。GLBはすでに存在するため二重アップロードしない。
4. Pages deployment successを確認。
5. ここで自動作業を止め、iPhone実機操作を本人へ依頼。
6. その後は診断JSONをもとに、PWA navigation/cache/GLB render/backup/model behaviorを切り分ける。

## 9. 操作記録の扱い
- 実際のbranch/commit/path/CI runを確認して記録する。想定・未検証を完了扱いしない。
- ツールが動いていない時にバックグラウンドで作業継続していると説明しない。
- 次のセッションでは最初にこのhandoffと最新Work logを読み、GitHub branch headを再確認する。
- 古い監査記録の「GLB upload待ち」は2026-12-15のアップロードによって解消。後続の最新追記を優先。


## 10. Latest final release state (2026-12-15; supersedes earlier "not deployed" notes)
- Pages branch `trial0-v0.2.1-diagnostics` final HEAD: `4358548dfdabe5c9e237a49b9184f1d7883299cd`.
- Pages deployment Run #37 success: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49503136131.
- Final published root contains `index.html`, `sw.js` v07, `manifest.webmanifest`, `Zerochi.glb`, `trial0-zerochi-core-v091.html`, and `zerochi-webgpu-probe-v01.html`.
- Work branch final HEAD: `967551e5bc792e9295f6c35214b16992fd1c572b`; final CI #46: 57 passed / 0 failed — https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49502984960.
- Both Core and WebGPU diagnostic now link back to `./`. Existing PWA home contains separate links to Core and no-download probe.
- Manifest blob unchanged: `28895fa519965bffd840bceee19abd5f1d58b6e3`; GLB blob unchanged: `615959a006ec4cc66f90081c21c0bff7bd40cd75` (2,193,252 bytes). `main` remains unchanged.

### Exact user operation now required
Use the **existing iPhone Home Screen PWA**, not a fresh icon or standalone Safari tab. Re-open it once if its home screen does not yet show the two new links, allowing the v07 Service Worker to take over. Then run `WebGPU端末診断（モデルDLなし）` and copy the JSON. Return to the PWA home and open Core; check PWA marker / individual ID before touching stored data. Next render Float/Greet from the original GLB and close the avatar. Check memory/backup without restoring. Leave model inference until after, and only start the pre-existing 135M profile if cache inventory says all files are already present. If anything fails, stop and share only the diagnostic JSON / screen, not a password or private memory content.

The probe's PASS does not guarantee a model will fit. 57 CI tests and successful Pages deployment are static/source hosting validation, not real device validation.