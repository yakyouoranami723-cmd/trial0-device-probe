# ゼロち｜Trial Zero Core v0.9.1（実機検証前）

**目的**: v0.9.0の個体ID・会話・記憶・暗号バックアップ・WASM推論・採用済み3Dの範囲を維持し、復旧安全性と診断ログの継続性を改善する試験版です。本番版ではありません。

## 対象と保全条件

- 対象端末: iPhone 16
- 対象: 既存のホーム画面PWAと、その保存済みモデルキャッシュ
- 対象サイト: https://yakyouoranami723-cmd.github.io/trial0-device-probe/
- Pages公開元: trial0-v0.2.1-diagnostics
- 作業・監査ブランチ: work/zerochi-core-v090-integration-20261205
- v0.9.0は変更せず残しています。
- main、診断ブランチの既存 index.html / sw.js / manifest.webmanifest、PWA識別子、既存モデルキャッシュ、過去の診断記録は変更・削除しません。
- PWA識別子 trial0-v083-canonical-pwa と既定IDの一致がなければ、個体を作成せず停止します。
- 新しいホーム画面アイコンや新しいモデルキャッシュキーは作りません。

## v0.9.1で変えたこと

1. **暗号鍵欠落時の復旧ガード**
   - 鍵レコードがない場合、vaultだけでなくturns / memoriesにもレコードが残っていないか先に確認。
   - 暗号化済みレコードが残っていれば、新しい鍵・個体を作らず停止。既存レコードも削除・上書きしません。
   - v0.9.0と同じIndexedDB名・ストア構成を使うため、既存の正常な保存データを引き継げます。

2. **診断ログの端末内継続保存**
   - 最大55件の時刻・工程名・件数・短いエラー情報をlocalStorageに保存。
   - 許可リストにある項目だけ記録します。会話本文、AI回答、長期記憶、パスフレーズはログに追加しません。
   - ログは暗号化Vaultとは別の非機密メタデータです。サイトデータ削除やブラウザの保存整理で消える場合があります。
   - ロード開始、キャッシュ確認、モデル初期化、生成開始/完了/失敗、pagehide、JavaScriptエラーなどを記録します。
   - 既存モデルを再ダウンロードする機能、キャッシュ削除、Service Worker登録変更は追加しません。

3. **IndexedDB transaction handling**
   - transaction error / abortの両方をrejectし、versionchange時にDB接続を閉じます。

4. **バックアップ検証の強化**
   - Base64の正規形式、salt 16 bytes、IV 12 bytes、GCM ciphertextの最小長と上限を確認。
   - 個体情報、会話状態、時刻、文字数、記憶のsource/scope、ID重複を検証。未対応・破損・不正レコードは復元前に拒否。
   - 誤ったパスフレーズはAES-GCM認証で拒否されることを自動テスト。

5. **復元を一括IndexedDBトランザクション化**
   - identity / turns / memoriesを同じreadwrite transactionで処理。
   - すべてのレコードを端末内鍵で暗号化してからトランザクションを開始。
   - 異なる個体の復元は、現在のturns/memoriesが空であることと端末内暗号鍵が存在することを同じトランザクション内で確認。
   - add()で既存IDとの衝突を拒否。重複や保存エラーでabortしたとき、identityだけ変更される・記憶だけ途中追加される状態を防ぐ。

6. **操作時の失敗処理**
   - 記憶の参照停止/再開は保存成功後に画面状態を変更。
   - 手動再送の保存失敗を中断状態として表示し、未処理例外を放置しない。
   - GLB読み込み途中で失敗した場合、作成済みWebGL rendererをdispose / forceContextLoss。

7. **診断・端末容量表示**
   - 診断履歴はホーム画面PWAの識別子確認後にのみ読み書き。
   - ModelRegistryの実際のcached / required数を表示。固定の「5/5」表示は廃止。
   - StorageManager.estimate()が利用可能なブラウザでは、サイト保存領域の使用量・上限・概算残量を端末内だけで表示・記録。これはRAM/GPUメモリ量ではない。

## 推論と保存の現在仕様

- Transformers.js 4.3.2 / SmolLM2-135M-Instruct-ONNX / CPU-WASM / q4f16。
- Transformers.js の ModelRegistry.is_pipeline_cached_files() で実際の必要ファイルとキャッシュ状態を確認。必要ファイル一覧が空・不正ならfail-closed。全ファイルの cached=true と allCached=true の両方を要求し、不足ファイル名（最大10件）と保存済み数 / 必要数を端末内診断ログへ記録。条件を満たさなければ起動を拒否してモデルを新規取得しません。
- 1回のモデル起動につき最大2回の自由生成後に自動解放。3回目は同じ起動で実行しません。
- 送信前にpending状態を端末内保存。処理中断時は自動再送せず、本人が確認して手動再送。
- 日本語の簡単な挨拶・記憶照会は決定的ルール。135Mモデルの自由会話は英語中心で、日本語の品質を保証しません。
- 個体ID・会話・記憶は個体専用。Light/Oto、Firebase、外部AIとの共有なし。
- 長期記憶は明示手動登録のみ。参照停止と完全削除を分けます。
- バックアップはPBKDF2-SHA256 310,000回 + AES-256-GCM。モデル重みと端末内CryptoKeyは含みません。復号確認と復元は別操作です。

## 正式採用GLB

- ファイル名: Zerochi.glb
- サイズ: 2,193,252 bytes
- SHA-256: bc3c237f9384c449a17c3683bcec60b0aa2c4e96205806e76cd6ee2272a08021
- Git blob SHA-1: 615959a006ec4cc66f90081c21c0bff7bd40cd75（GitHub上でアップロード後に同一バイナリか照合するための値）
- 13 meshes / 1 skin / 27 joints / Float・Swim・Greet
- Core ZIP内のGLB、Libraryに保存されていた単体GLBの両方で同じSHA-256を確認。
- 元バイナリを再生成・変換しない。

## GitHub配置と本人の操作が必要な箇所

公開先に必要なファイルは、診断ブランチのルートに次の2つです。

- trial0-zerochi-core-v091.html
- Zerochi.glb

ファイル名は変更しません。新しいホーム画面アイコンは追加しません。

**PWA内の起動導線は作業ブランチで準備済み、Pages公開前です。** 既存index.htmlにCoreリンクとWebGPU診断リンクを追加し、Service Workerをv07へ更新する案をステージしました。WebGPU診断はモデルDL・推論を行わない独立ページです。v07は以前のshell cacheを削除せず残し、Core HTMLとWebGPU診断HTMLをshellへ追加します。2.19MBのGLBはinstall時に一括取得せず、初回3D表示時に別cacheへ保存します。モデルキャッシュやTransformers.js runtime cacheには触れません。Manifestのid / start_url / scope / displayは変更しません。

2026-12-15、本人が `trial0-v0.2.1-diagnostics` ブランチのルートへ `Zerochi.glb` をアップロード済み。サイズは2,193,252 bytes、Git blob SHA-1は `615959a006ec4cc66f90081c21c0bff7bd40cd75` で、採用済み原本として以前記録した値と一致する。今回、同じGit blobを作業ブランチのルートにも追加し、CIでSHA-256・GLBヘッダー・JSON・リグ・アニメーション名を検査する。アップロード作業は完了しており、再アップロードは不要。公開ブランチへの反映は、この追加検査成功後にCore HTML・index.html・sw.jsを一体で行う。

## iPhoneでの実機検証順

1. 同じ既存ホーム画面PWAからv0.9.1を開き、個体IDと「ホーム画面PWA」表示を確認。
2. 「こんにちは」でルール応答を確認（LLMではない）。
3. 記憶タブでテスト用の無害な項目を1つ手動登録し、記憶照会を確認。
4. PWAを再読み込みし、履歴と記憶を確認。
5. 設定・保全で保存容量の概算を確認。暗号バックアップを作成し、ファイル保存を確認。「内容を確認」で復号だけ試す。最初の検証では復元を実行しない。
6. 採用GLBのFloatを表示し、Greetを試し、3Dを閉じる。
7. AIを起動して短い英語で1〜2回だけ生成。3回目は試さない。異常な発熱、画面停止、アプリ終了があれば中断。
8. 「診断JSON」をコピーして共有。会話内容、記憶本文、パスフレーズは含めません。

## 最新の静的・回帰検証（2026-12-15）

- GitHub Actions Run #39: **SUCCESS / 47 tests passed / 0 failed**
- Run: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49455139493
- Commit: `ca0bfac6c015bc4bdbc8d9d58ed7f18888564dc8`
- Tested: inline JS syntax, import map, unique DOM IDs, PWA identity gate, key-missing fail-closed behavior, diagnostics storage and event-listener gating, strict model-cache inventory validation, encrypted backup and atomic restore behavior, retry/hold error handling, privacy-safe failure logs, WebGL cleanup, storage estimate UI, PWA in-scope Core link, service-worker JavaScript syntax, v07 shell precache, separate GLB cache, preservation of old shell/model/runtime caches, and unchanged manifest identity/scope.
- The restore tests use a deterministic IndexedDB mock. They validate transaction control flow, not Safari's real IndexedDB implementation.
- Static/regression success does **not** verify iPhone Safari, real CryptoKey persistence, actual model inference, WebGL/GLB rendering, FPS, storage quota behavior, or Service Worker update behavior on the actual iPhone.

## 未確認

- iPhone実機での個体初期化、CryptoKey再読込、localStorage診断ログの永続性。
- 既存WASMキャッシュ認識、モデル初期化、日本語・英語の品質と速度。
- IndexedDB容量・永続化・サイトデータ整理時の挙動。
- バックアップファイルの保存・復号・復元。
- Three.js / GLBの実描画、FPS、メモリ、バックグラウンド復帰。
- 完全オフライン稼働、Firebase、音声、検索、Light/Otoとの共有。

静的検査やGitHub Actions成功はiPhone実機合格を意味しません。

## 公開状態の最終確認（2026-12-15）

<badge>2026-12-15 公開成功</badge>

既存のGitHub Pages / Home Screen PWA内にTrial Zero Core v0.9.1と、独立したWebGPU診断ページを公開済みです。公開先は新規アプリや新しいアイコンではなく、これまでのPWAと同じorigin / scopeです。

- PWA公開ブランチの最終commit: `4358548dfdabe5c9e237a49b9184f1d7883299cd`
- GitHub Pages deployment Run #37: **SUCCESS** — https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49503136131
- 直前の初回公開 Run #36もSUCCESS — https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49502687514
- 最終回帰検査 Run #46: **57 tests passed / 0 failed** — https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49502984960
- 作業ブランチ最終commit: `967551e5bc792e9295f6c35214b16992fd1c572b`
- `main` は変更していません。

公開したファイルは既存 `index.html`、Service Worker v07、Core v0.9.1、no-download WebGPU probe、既にアップロードされていたGLBです。CoreとWebGPU診断の両方にPWAトップへ戻るリンクも追加しました。Manifestはid/start_url/scope/displayを含め、元のblob SHA `28895fa519965bffd840bceee19abd5f1d58b6e3` のまま変更していません。GLBも元ファイルのままで、2,193,252 bytes / Git blob SHA `615959a006ec4cc66f90081c21c0bff7bd40cd75` です。

### 次の段階はiPhone実機確認

1. **これまで使っていた同じホーム画面PWAのアイコン**から開く。新しいアイコンを追加したり、Safariの通常タブを新しく作ったり、サイトデータを消したりしない。
2. トップ画面に「WebGPU端末診断（モデルDLなし）」が出ていることを確認。表示されない場合はアプリを一度閉じて同じアイコンから再度開く。まだ出なければ操作を止めて画面を共有する。
3. WebGPU診断を実行し、表示されたJSONをコピーする。診断はモデルDL・推論を行わず、Adapter/Device確認後にDeviceを解放する。成功してもQwen 0.5B/1.5Bがロードできるという意味ではない。
4. トップへ戻り「ゼロちCore v0.9.1」を開く。個体IDと「ホーム画面PWA」の状態が確認できなければ先へ進まず、画面を共有する。
5. Coreの3D欄で正式採用GLBのFloat/Greetを確認し、最後に「3Dを閉じる」。これはWebGL描画・メモリの実機検証。失敗時は診断JSONをコピーし、何度も再試行しない。
6. 会話・記憶のテストは機密情報を使わずに行う。バックアップは作成と復号プレビューまで。**復元ボタンはまだ押さない。**
7. AI起動は最後。既存のSmolLM2-135Mモデルが完全にキャッシュ済みと確認できたときだけ試す。Coreは不足モデルを自動DLしない。キャッシュ不足の表示なら起動を繰り返さず停止する。起動できた場合も一度につき最大2回答。

今回の57件はNode上の静的・回帰テストです。iPhone Safari/WebKit実機のWebGPU、暗号鍵永続性、GLB表示、FPS、WASM推論・速度、バックグラウンド復帰はまだ検証されていません。