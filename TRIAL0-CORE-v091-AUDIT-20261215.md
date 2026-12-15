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


---

## v0.9.1 第2回監査・復旧/操作耐性の強化（2026-12-15）

### 暗号バックアップ・復元
- Base64の正規形式、salt 16 bytes、IV 12 bytes、ciphertext長を検査する strictBackupBytes を追加。
- identityのkind/schema/date/name/modelProfile、conversationのstate/origin/date/text limits/retryCount、memoryのactive/source/scope/date/size、各store内のID重複を復号直後に検証。
- 誤パスフレーズ、壊れたsalt/IV、短いciphertext、重複ID、不正state/schemaは復元前に拒否。
- identity・turns・memoriesを同じIndexedDB readwrite transactionで処理。
- 端末内CryptoKeyの存在、別個体の復元先が空かどうかをtransaction内で確認。
- identity/turns/memoriesをすべて端末内Keyで暗号化してからtransactionを開始し、既存レコードは add() で上書きせず衝突時abort。
- 異なる個体の復元先に既存データがある場合、鍵がない場合、ID重複の場合は全体をabortする。

### UI・操作エラー処理
- 記憶の参照状態はIndexedDB保存成功後にUI側オブジェクトへ反映。
- 会話再送の保存失敗はinterruptedとして画面へ表示し、unhandled rejectionを避ける。
- 生成開始前のpending保存と生成完了後の保存に失敗した場合、未保存回答を完了扱いにしない。
- GLB読み込み中に失敗した際は、作成済みWebGL rendererをdispose / forceContextLossする。

### 端末診断・キャッシュ表示
- 固定の5/5表示を廃止し、ModelRegistry.is_pipeline_cached_files() の実際のfiles[]から cached / required countを表示。
- 必要ファイル一覧が空、またはfile名/cached状態の型が不正ならfail-closed。
- allCached=trueだけでは起動を許可せず、files[]が非空で全ファイルcached=trueであることも要求。
- 診断ログへallCached、cached数、required数、不足ファイル名（最大10件）を記録。会話内容は記録しない。
- allCached=falseならモデルを起動せず、新規モデル取得もしない。
- StorageManager.estimate()対応時に、サイト保存領域の使用量・上限・概算残量を端末内で表示。これはRAM/GPUメモリではない。
- 診断ログはappOK()（既存のホーム画面PWA識別子確認）後に初めて復元・書き込み。通常Safariタブや無関係なページではlocalStorage診断領域に触れない。

## 自動検証
- GitHub Actions Run #18: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49452780363
- Commit: ab4f2ff31d24e31d4864cc9b4d907bbe322d0e53
- Result: **SUCCESS / 30 tests passed / 0 failed**
- 暗号バックアップのPBKDF2-SHA256 310,000回 + AES-256-GCMの実暗号往復、wrong-passphrase拒否、malformed payload拒否、restore transaction mockでの正常/abort/duplicate/missing-key境界、DOM/JS/static invariants、cache/storage UI、PWA diagnostics gateを確認。
- ただしrestore transaction mockはSafari実IndexedDBではない。iPhone SafariのCryptoKey永続性、IndexedDB、WASM推論、WebGL/GLB表示、FPS、端末メモリは未確認。

## 公開ブランチとの差分保全（2026-12-15 最終照合）
- `main` head: `81e1053498d3a0ce015a5a553d9772f609248773`（変更なし）
- Pages `trial0-v0.2.1-diagnostics` head: `1bf73b025a49f4ef74c579eb1523a5971fd5b2be`（変更なし）
- 作業branchでのみv0.9.1 HTML・説明書・テストを更新。
- Pages公開branchには `Zerochi.glb` と `trial0-zerochi-core-v091.html` はまだ存在しない。
- 3D-lightはユーザーがアップロードした別HTML。削除・変更していない。

## 次の必要操作（PCから1回）
1. Repository `yakyouoranami723-cmd/trial0-device-probe` を開き、branch `trial0-v0.2.1-diagnostics` を選ぶ。
2. ルート直下へファイル名を変えず `Zerochi.glb` 単体をアップロード（ZIPではない）。Commitはこのbranchに限定し、`main`へ直接コミットしない。
3. 期待サイズ `2,193,252 bytes`、SHA-256 `bc3c237f9384c449a17c3683bcec60b0aa2c4e96205806e76cd6ee2272a08021`、Git blob SHA-1 `615959a006ec4cc66f90081c21c0bff7bd40cd75` を照合する。
4. GLB一致が確認できてから、こちらが同じPages branchに `trial0-zerochi-core-v091.html` を追加する。index.html / sw.js / manifest / existing PWA cacheは変更しない。


---

## v0.9.1 第3回監査・モデルキャッシュ判定のfail-closed化（2026-12-15）

### 変更
- ModelRegistryの結果が `allCached: true` でも、必要ファイル一覧が空なら起動不可。
- files[]の各要素について、file名が文字列、cachedがbooleanであることを要求。
- files[]が非空で、全要素cached=true、かつallCached=trueの3条件を満たす場合だけ起動許可。
- 不足ファイル名を最大10件、cached数、required数、allCachedを端末内診断ログへ記録。
- ModelRegistry API自体が例外を返した場合、cacheReady=falseに戻し、model_cache_check_failedとして短いエラー情報を記録して呼び出し元へ再throw。
- 会話本文、回答、記憶本文は引き続き診断ログ対象外。

### 追加検証
- 空files + allCached=true → 拒否
- すべてcached=true + allCached=true → 許可
- malformed cached type → 拒否
- allCached=trueだが1ファイル不足 → 拒否
- ModelRegistry API例外 → cacheReady=false / failure log / callerへthrow
- GitHub Actions Run #24: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49453773319
- Commit: `f85e68369c969c02c398df6080a99092266f9716`
- Result: **SUCCESS / 36 tests passed / 0 failed**
- Run #22はVMの別realmで生成された配列・オブジェクトをNode assert.deepEqualで比較したテストハーネス側の問題。実装側ではなくJSON値比較に修正し、Run #24で全テスト成功。

### 外部仕様確認
- Transformers.js v4 ModelRegistry公式APIは `is_pipeline_cached_files()` が `allCached` と `files: [{file,cached}]` を返すと説明。
- API reference: https://huggingface.co/docs/transformers.js/api/utils/model_registry
- v4.3.2 release notes: https://github.com/huggingface/transformers.js/releases/tag/4.3.2
- この外部仕様確認はAPIの形を裏付けるもの。iPhone実機のキャッシュ状態を確認したものではない。


---

## v0.9.1 第4回監査・中断保留と復元完了状態の正確化（2026-12-15）

- 未完了会話を「保留」にする操作で、IndexedDB保存成功前にメモリ上のstateを書き換えないよう修正。
- 保留保存に失敗した場合はinterrupted状態を維持し、画面に失敗を表示。未処理Promise rejectionを残さない。
- 保留日時 `heldAt` を暗号バックアップの検証・復元対象に追加。
- バックアップ復元では、一括IndexedDB transactionが成功した時点を `committed` として明示。
- transaction commit後の画面再読込で失敗した場合に「復元自体が失敗し、部分反映していない」と誤表示しないよう分岐。保存済みなのでページ再読込による確認を案内する。
- `backup_imported` 診断イベントをtransaction commit直後へ移動し、commit後にUI再読込が失敗しても保存済みの事実をログに残す。
- GitHub Actions Run #28: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49454003588
- Commit: `20ef87d6057f82aa323fefc4b0d8110c11d05106`
- Result: **SUCCESS / 39 tests passed / 0 failed**
- 追加テスト: interrupted→heldの保存順序、復元commit後のエラー表示区別、heldAtのバックアップ保持。
- Run #25–#27の失敗は変更に追従していないテスト期待文言が残っていたことによる。実装変更に合わせてテストを更新し、Run #28で39件すべて成功。
- 実機SafariのIndexedDB / CryptoKey / iPhone上の復元操作は依然未確認。


---

## v0.9.1 第5回監査・未認証ページからの診断イベント遮断（2026-12-15）

### 発見した問題
- 診断履歴の復元とpage_open記録はPWA識別子確認後に移動済みだったが、pagehide / window error / unhandledrejection / visibilitychangeのイベントリスナー登録自体はグローバルに残っていた。
- そのため、正規PWAでないSafariタブでも、ページ終了やエラー時に診断ログがlocalStorageへ書かれる可能性が残っていた。

### 修正
- 診断イベントリスナーを `installAppListeners()` にまとめた。
- `boot()` 内で `appOK()` のゲートを通過した後だけ、診断履歴復元・リスナー登録・page_open記録を行う。
- Safari通常タブや別オリジンからは、診断localStorageに触れず、診断イベントリスナーも登録しない。
- 通常のアプリ機能イベント登録は従来どおりだが、個体初期化はゲート通過後のみ。

### 検証
- 自動テストで、pagehide / error / unhandledrejection / visibilitychange listenerがinstallAppListeners内にだけ存在すること、installAppListeners呼び出しがappOK確認後であることを確認。
- GitHub Actions Run #31: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49454299994
- Commit: `ae11e705fc53ffc46cb76a83e0f56aea0a65a55a`
- Result: **SUCCESS / 39 tests passed / 0 failed**
- Run #29–#30は移動後のテスト境界と古い期待値を調整する過程の失敗。Run #31で修正済みの現行テストが全件成功。
- これは静的な登録位置検査。iPhone SafariでのlocalStorageアクセス監視や実機挙動は未検証。


---

## v0.9.1 第6回監査・保全操作の失敗ログと3D解放処理（2026-12-15）

### 診断ログの拡張
- 保存容量の確認失敗、バックアップ作成失敗、復元プレビュー失敗、復元失敗、記憶保存/参照切替/削除失敗、3D読込失敗、3D解放失敗、未完了会話の保留失敗を、エラー短文だけ許可するイベントとして追加。
- 復元失敗ログは `committed` の真偽と短いエラー情報のみ。会話本文・記憶本文・パスフレーズは含めない。
- 復元プレビュー成功時は同一個体か、会話件数、記憶件数を記録。内容そのものは記録しない。

### 3D解放耐性
- 3Dアバターのactive参照を解放処理より先にnull化し、アニメーションループが継続しないようにする。
- 解放処理が例外になった場合、renderer.dispose() / forceContextLoss()を追加で試み、エラーを端末内診断ログへ記録する。

### 検証
- GitHub Actions Run #35: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49454613590
- Commit: `2d10917ecdcb73a433843727980baa4834b5b77d`
- Result: **SUCCESS / 41 tests passed / 0 failed**
- 追加テスト: 3D解放時のactive参照先行null化とrenderer解放再試行、保全操作のエラーログが許可リストの短いエラー項目だけであること。
- Run #34はrestore_failedの診断フィールドがcommitted + errorの2項目である点をテストが反映していなかった。テスト期待値を合わせ、Run #35ですべて成功。
- これも静的/VM検査。実機GPUの完全解放やSafariの実エラー挙動は未検証。


---

## 公開時の起動導線・再確認（2026-12-15）

公開ブランチの既存ファイルを直接確認した結果、READMEの以前の案内に誤りがあったため訂正した。

### 確認した現行ファイル
- `index.html` blob: `d4159bac7d0f6d76ad8f3a016881fea593925514`
- `model-test.html` blob: `853372cae0bd26cf12c45c586a52b60ba39b821`
- `sw.js` blob: `da494652384408c5889c02cc06d7bf9331818835`
- `manifest.webmanifest` blob: `28895fa519965bffd840bceee19abd5f1d58b6e3`

### 実際に分かったこと
- `index.html` には `model-test.html` へのリンクはあるが、URL入力欄やCoreへのリンクはない。
- `model-test.html` にもCoreへのリンクやURL入力欄はない。
- Manifestのscopeは `./`、displayはstandalone。
- Service Workerは同一オリジンのGETをcache-firstで扱い、shell cacheにindex / model-test / model-test.js等を登録。Core HTMLとGLBはshell precache対象ではない。
- したがって「既存PWAのページ移動欄へCore HTML名を入力する」という従来のREADME手順は成立しない。誤案内をREADMEから削除・訂正した。

### 保全方針
- 現行Pages branchのindex / sw / manifest / cacheは未変更。
- 新規ホーム画面アイコン追加も行わない。
- 公開時に、既存PWAのscope内でCoreへ到達できるリンク導線と、Service Worker更新時に既存モデルキャッシュを消さない方法を追加検証する。
- 起動導線の方法が確定するまでは、Core HTML/GLBをPages branchへ公開しない。


---

## 起動導線のステージング・非破壊Service Worker案（2026-12-15）

### 発見事項
- 現行index.html / model-test.htmlにはCoreへのリンクもURL入力欄もなく、既存PWAから新規Core HTMLへ移動する方法が存在しない。
- 以前のREADMEにあった「ページ移動欄へファイル名を入力」は誤り。READMEを訂正した。

### 作業ブランチにステージした案
- index.htmlへ同一scope内のCoreリンクを追加。
- Service Worker cache名をv06からv07へ更新し、shell precacheへCore HTMLを追加。
- 旧shell cacheを削除しない。rollback用として残す。
- 同一オリジンの通常リクエストはv07 cacheを先に検索し、未登録なら旧cacheをfallbackとして検索。
- GLBはinstall時にprecacheせず、初回取得成功時に `trial0-zerochi-assets-v01` へ別保存。容量不足時も元の応答を妨げないようcache.put失敗は握りつぶす。
- Transformers.js model cache、runtime jsdelivr cacheには削除処理を行わない。
- manifest.webmanifestのid / start_url / scope / displayは不変更。
- Pages公開branchとmainは未変更。index / swの更新は作業branchのみ。

### 回帰検査
- GitHub Actions Run #38: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49455035102
- Commit: `391e7a0d5cf3fbf1671e7354c308dc9118866a51`
- Result: **SUCCESS / 46 tests passed / 0 failed**
- 追加検査: PWA内Coreリンク、v07 shell precache、GLB専用cache、旧shell/model/runtime cacheを削除しないこと、manifest識別子/scope維持。
- これは静的検査。iPhoneでのService Worker更新、古いcacheの実際のfallback、GLB cache、standalone navigationは未実機確認。

### 公開条件
- GLB原本のPCアップロードとSHA照合が完了するまで、Pages branchへはCore / index / swのいずれも反映しない。
- 公開時はCore HTML・GLBが揃っていることを確認してから、index + swの同一リリース更新を行う。これにより新しいリンクだけが先に表示される状態を避ける。


### 起動導線ステージの追加検証（追記 2026-12-15）
- Service Workerソースの構文検査を追加。ブラウザAPIは実行せず、構文のみ検査。
- GitHub Actions Run #39: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49455139493
- Commit: `ca0bfac6c015bc4bdbc8d9d58ed7f18888564dc8`
- Result: **SUCCESS / 47 tests passed / 0 failed**
- 現在のindex.html / sw.js変更は作業branch内だけ。Pages公開branchとmainは未変更。


---

## 最新状態の追記：GLB本人アップロード完了・作業ブランチへの取り込み（2026-12-15）

### アップロード確認
- 本人が `trial0-v0.2.1-diagnostics` ブランチのリポジトリルートへ `Zerochi.glb` を追加済み。Pages branchのheadは `19e35a22de7deaef04f0bbb8ca0dd12a3ed15d46`（commit message: Add files via upload）。
- GitHub上のファイルサイズ: **2,193,252 bytes**。
- Git blob SHA-1: `615959a006ec4cc66f90081c21c0bff7bd40cd75`。過去のCore ZIP / Library原本監査に記録された値と一致。
- base64で取得した元データから改行・空白だけを除去してGit blob APIへ登録。作成されたblob SHAも同値であり、バイナリ再エンコード・変換なしで同一Git blobを参照できることを確認。

### GLB構造確認
- Magic `glTF`、version 2、headerの宣言サイズと実サイズが一致。
- Scene `Zerochi`、40 nodes、13 meshes、1 skin / 27 joints。
- Animation clip: `Float` / `Swim` / `Greet`。Materials 4、textures 1、images 1。
- この確認はGLBコンテナとJSONメタデータの検査であり、Three.js描画、アニメーション再生、FPS、Safariメモリを検証したものではない。

### 作業ブランチへの取り込みと追加CI
- 同一Git blob SHAの `Zerochi.glb` を作業ブランチのルートへ追加。
- `tests/zerochi-avatar-asset.test.mjs` を追加し、サイズ・SHA-256・GLBヘッダー/JSON chunk・scene・mesh/skin/joints・animation clip・Core側の参照名を検査。
- CI path filterへ `Zerochi.glb` を追加し、後日GLBだけ更新された場合にも検査が起動するようにした。
- 公開ブランチへの反映前に、まずこのCIを実行する。成功した後、Core HTML・index.html・sw.jsを一体でPages branchへ更新する。

### 現在の停止条件
- GLBアップロード待ちは解除。
- 次の停止地点は、asset-integrity CI成功後にPages deployment成功を確認した時点。そこから先はiPhone 16 / iOS 26.6の既存ホーム画面PWAで本人の実機操作が必要。
- WebGPU probeは別ページのままで、モデルを自動ダウンロードしない。実機でGPU adapter結果を得てから低メモリ候補の推論試験を検討する。


### WebGPU診断ページの既存PWA導線（2026-12-15）
- 作業branchのindex.htmlから `zerochi-webgpu-probe-v01.html` を開けるリンクを追加。
- Service Worker v07のshell precacheに診断ページを追加。Core会話機能へ混ぜず、明示操作の時だけ実行される独立診断を維持。
- 診断ページはモデルDL・推論・永続ストレージアクセスなし。adapter/device確認後にdeviceをdestroyする。
- PWA launch testでリンクとshell登録を確認する。Pages branchへの公開は未実施。


---

## Pages deployment completed and next real-device gate (2026-12-15)

### Published release
- Final Pages branch: `trial0-v0.2.1-diagnostics`
- Final Pages commit: `4358548dfdabe5c9e237a49b9184f1d7883299cd`
- GitHub Pages Run #37: **SUCCESS** — https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49503136131
- Initial Pages Run #36: **SUCCESS** — https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49502687514
- Published assets: existing index.html, SW v07, Core v0.9.1, WebGPU probe v0.1, approved Zerochi.glb; original manifest unchanged.
- Both Core and WebGPU probe now have an explicit link back to the PWA root.
- No change to `main`.

### Verification
- Work branch final commit: `967551e5bc792e9295f6c35214b16992fd1c572b`
- CI Run #43: 55/55 success, including GLB SHA-256, GLB header/JSON/rig/animation tests.
- CI Run #44: 55/56; one newly added test assertion failed because it parsed the shell list using an incorrectly escaped newline literal. This was a test-harness-only failure, not an application/runtime failure.
- CI Run #45 after correction: 56/56 success.
- CI Run #46 after adding Core/probe return-home links: **57/57 success** — https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49502984960

### Manual iPhone gate
Next validation must use the existing Home Screen PWA on iPhone 16 / iOS 26.6. First execute the no-download WebGPU probe and copy its JSON. Then verify the Core's PWA/identity gate, render the original GLB and play Float/Greet, close the avatar, then perform non-destructive memory/backup checks. Backup restore remains prohibited for the first pass. Existing 135M WASM inference may only be tried if the pre-existing model cache is fully present; no model download is triggered. Stop on any cache-miss, PWA identity-gate failure, blank avatar, WebGL error, or page termination and collect the diagnostics.

GitHub CI success and Pages deployment success do not imply iPhone runtime success.