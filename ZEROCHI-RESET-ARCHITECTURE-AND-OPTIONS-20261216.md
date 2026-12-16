# Trial Zero / ゼロち：前提の再監査と方式再設計

作成: 2026-12-16 JST  
対象: iPhone 16 / iOS 26.6 / 既存ホーム画面PWA / Chromebook開発  
区分: 研究・設計提案。実機で未確認の内容を成功扱いしない。

## 0. この文書の役割

今回の再監査は「SmolLM2をQwenへ置換する」だけではない。ゼロちの目的、個体性、端末制約、モデル調達、推論実行、知識、記憶、UI接続を別々に見直し、最も失敗コストの低い実験から順に行う。

## 1. 変えてはいけない目的と制約

### 1-1. 目的・境界

- Trial Zero / ゼロちは、Light/Otoとは別の個体・別コードとして育てる。
- Light/Otoは軽音楽部全体が共有する二つの役割・人格。個人用ゼロちと無条件に同一化しない。
- ゼロちの個体性は、個体ID、名前・設定、記憶、会話履歴、アバター、権限、監査・復旧情報で継続させる。
- モデル重みは個体そのものではなく、交換できる推論エンジンとして扱う。
- 会話履歴、長期記憶、参照知識、システム指示、モデル実行状態を分離する。
- ユーザーが明示的に記録したことと、AIが推測したことを混ぜない。共有領域は本人確認・範囲・目的・撤回・出典・確度を必須とする。
- 既存のLight/Oto共有データは、ゼロちが勝手に編集・削除しない。新規共有候補の追記は出典・確度を維持し、別途確認する設計を維持。
- 文字会話・保存・復旧の安定を、3D、音声、監視、自己改善より先にする。

### 1-2. 現実の制約

- 利用端末はiPhone 16 / iOS 26.6。開発端末は学校のChromebook。Xcodeは利用できない。
- 既存のホーム画面PWAが正本。別のPWAを再インストールしない。7日ごとの再署名・再インストールを必要とする運用は避ける。
- 無料・個人・プライバシー重視・可能な限り端末内完結。
- 既存の個体ID、IndexedDB `trial0-zerochi-core-v090`、暗号化Vault、手動バックアップ、採用GLB、SmolLM2キャッシュ `trial0-smollm135-v060` を壊さない。
- 新モデルを試す場合は別キャッシュキー・別診断名前空間を用いる。サイズ、ファイル一覧、総取得量、保存余裕を確認してから、ユーザーの明示操作で取得。
- コードが存在すること、CIが通ること、Pagesに公開されたこと、実機で動いたこと、品質に合格したことは別々に記録する。
- 完全オフラインは未確認。モデルの重みがキャッシュ済みでも、Transformers.js / ONNX Runtime / WASMのCDN取得が残る構成は完全オフラインではない。

## 2. ここまでの失敗から外すべき固定観念

### 固定観念A：個体AIには自分専用のモデル重みが必要

不要。人格・個体ID・記憶・履歴はアプリ側のデータで表現し、推論エンジンは別アダプターにできる。モデルを変えても同じ個体を継続できる構造を優先する。

### 固定観念B：AIの知識はすべてモデル重みに覚えさせる

不要。一般知識は検索・参照資料・ローカル文書から取り出してモデルへ渡せる。個人の記憶はVaultから条件一致で取り出す。モデルに覚えさせるのではなく、必要な情報を適切な権限・出典つきで「参照」させる。検索結果とモデルの推測は表示上も分ける。

### 固定観念C：PWAだけで完結できなければ失敗

必ずしもそうではない。iOSのShortcutsはURLスキームでブラウザから起動でき、固定入力を渡せる。Apple Intelligenceの「Use Model」はOn-Deviceモデルを選べる。PWAをUI・個体データの器として残し、OS標準のオンデバイス推論を比較基準として使う道がある。ただし、今回の試験は手動で結果を戻す評価用で、シームレスな本番接続ではない。

### 固定観念D：WebGPUはiOSで使えない

誤り。Safari 26はiOS上でもWebGPUをサポートする。過去のゼロちでは特定モデル・ランタイム構成でlogitsが全ゼロとなったが、これはWebGPU全体が使用不能という証拠ではない。新しいランタイムと別モデルで、CPU/WASMと独立して再評価する余地がある。

### 固定観念E：135Mが動いたから、これを強化すれば会話AIになる

誤り。SmolLM2-135M-Instructの公式モデルカードは、主に英語の理解・生成を想定すると明記している。v0.9.6では16トークンの処理が完了した一方、日本語回答は「今日線�」「元気語」「焼魚問題一：(1」と破綻した。実行成功と会話品質は独立。SmolLM2は実行環境の診断用に留める。

### 固定観念F：Qwen2.5-0.5Bなら次は解決する

まだ分からない。11/18のv0.5.1はキャッシュとWebGPUの読み取り専用診断で、モデル重みの取得・ロード・生成は行っていない。483MBのq4f16重みは確認したが、iPhoneでの生成成功は未確認。前回取得ファイルが揃わなかったこと、WebKit停止の既往もあり、今すぐ再ダウンロードする根拠にはならない。

## 3. 現在までの実測

| 版 | 確認内容 | 実機結果 | 判定 |
|---|---|---|---|
| v0.5.1 Qwen2.5-0.5B | Qwenのキャッシュ状態とWebGPU能力を読む | 一部キャッシュ、主要重みは未確認。生成なし | Qwenの推論未検証 |
| v0.6.3 SmolLM2 WebGPU | logits数値を診断 | 49,152語彙のlogitsが全て0 | この構成は不合格 |
| v0.6.4 SmolLM2 CPU/WASM | 同一の保存重みでCPU生成 | 短い英文出力を確認 | CPU経路は実行可能 |
| v0.7.0 | 固定英文2ターン | 2回生成、履歴を含む | 日本語品質・長期会話は未評価 |
| v0.8.0 | 自由入力 | 2回成功、3回目で完了記録なし | 連続ターンの安定性課題 |
| v0.9.2 | 日本語プロンプト、40トークン | 疑問符の連続 | 品質不合格 |
| v0.9.3 | 反復抑制 | 生成中に2回ページ再起動 | 安定性不合格 |
| v0.9.4 | デフォルトAsyncify、8トークン | load 7.698s / generate 4.872s / 中断0 | 1回の短文は完了 |
| v0.9.5 | 同じONNX Runtime版のplain WASM、8トークン | load 3.215s / generate 3.012s / 中断0 | より良い実行経路の証拠 |
| v0.9.6 | plain WASM、16トークン | load 1.935s / generate 4.994s / 中断0 | 16トークン実行完了。ただし日本語応答は意味不明 |

v0.9.6は `contextPairs:1` で、直近のAI会話1往復を次の質問に混ぜた。よって言語品質ベンチとしては汚染されている。一方、スクリーンショットでも3つの不自然な回答が目視確認できる。モデルの日本語会話適性は主モデルとして不合格。

## 4. 方式の選択肢を再比較

| 方式 | 何ができるか | 長所 | 短所・未確認 | 今の優先度 |
|---|---|---|---|---|
| Apple on-device model + Shortcuts | iPhone内蔵のAppleモデルをショートカットから利用 | 新しいLLM重みをPWAへDL不要。iPhone 16対応。日本語対応。On-Device選択時は簡単な要求をネットなしで処理 | PWAとVaultへ自動接続しない。Shortcutsアプリへ切替、結果を手動で戻す。端末のApple Intelligence設定とモデル準備状態に依存 | **最初に試す** |
| PWA + ONNX Runtime CPU/WASM + Qwen2.5-0.5B | カスタム重みをiPhone内キャッシュから推論 | 自分でモデルを選べる。ネット非接続後の推論を目指せる | q4f16重み483MBだけでなくtokenizer/config/runtime等が必要。過去に部分キャッシュ。実行時メモリ・速度・安定性未確認 | Apple基準を取った後 |
| PWA + WebGPU | GPU上でモデル推論 | Safari 26でWebGPU対応。CPU/WASMより高速化できる可能性 | 既往でSmolLM2のlogitsが全ゼロ。モデル・ランタイムごとに検証必須 | 別モデル・最新互換runtimeで再評価 |
| Native iOS + FoundationModels | SwiftアプリからAppleのオンデバイスモデルを直接利用 | OSのモデルをアプリに直接接続。Shortcutより自然な統合へ近づける | Xcode/Macが必要。現行Chromebookだけではビルドできない。既存PWAと別アプリの配布・署名も別課題 | 中長期候補 |
| ハイブリッド（端末内＋サーバー） | ローカルで個体データを保持し、必要時だけ外部AIへ | 高性能モデル・最新情報へアクセスしやすい | 通信、利用条件、料金、未成年者の規約、外部送信範囲を審査する必要。デフォルト送信にしない | 必要なら将来 |
| ルール＋検索・RAG＋モデル | アプリが情報を検索し、LLMが文章化 | 記憶・知識をモデルから分離。根拠や出典を保持。モデル交換しやすい | 検索品質・権限・重複/矛盾解決が必要。LLMの文章能力自体は別途必要 | **全方式共通の設計基盤** |

### 4-1. Apple側のオンデバイスモデルを試す根拠

- AppleのShortcutsガイド（iOS 26）は「Use Model」アクションをApple Intelligenceに接続する機能として記載。
- Apple公式のiPhoneガイドでは「On-Device」モデルは簡単な要求をネット接続なしで処理できると説明。
- Apple公式Foundation Models言語資料は、オンデバイスモデルは多言語で、Apple Intelligenceが対応する言語の入力・指示・出力を扱うと説明。日本語は対応言語に含まれる。
- Apple Developerの対応表は、iOS 26のA18搭載iPhone 16をFoundation Models対応機種に含める。iOS 26.4以降のFoundation ModelバリアントはAFM 2.1 Core。
- Apple公式ショートカットURLスキームはWebブラウザから実行可能で、`shortcuts://run-shortcut?name=...&input=text&text=...` の形式で初期テキストを渡せる。

本試験では、個人情報やゼロちの会話・記憶は渡さない。一般知識の固定プロンプトだけを使い、回答はユーザーが手動コピーする。回答をURLクエリでPWAへ返す方式はサーバーログや履歴に残る懸念があるため、今回の試験では使わない。

## 5. ゼロちの推奨アーキテクチャ（暫定）

### 5-1. Model-neutral core

- `IndividualIdentity`: 個体ID、名前、創設時刻、version、本人確認状態。
- `PersonaConfig`: 口調、応答傾向、禁止事項、言語、関係性。モデル重みとは分離。
- `ConversationStore`: 会話履歴。状態をpending / complete / failed / held等で明示。
- `PrivateMemoryStore`: 本人確認済み記憶。source、confidence、createdAt、updatedAt、scope、visibility、active状態を保持。
- `KnowledgeStore`: 外部資料・検索結果・共有知識。source URL、取得日時、版、確度、アクセス範囲を保持。
- `ToolBroker`: 検索・保存・共有などの許可リスト。モデルの文字列やJSONをそのまま実行しない。
- `ModelAdapter`: `availability / preflight / load / generate / release / capabilities` を持つ交換可能インターフェイス。
- `AuditLog`: prompt本文や回答本文ではなく、処理段階、時間、例外、参照件数、モデル版、実行経路を匿名化して残す。
- `AvatarController`: GLB・動作・状態表示。推論モデルと独立。

### 5-2. 応答フロー

1. 入力を受け取る。
2. deterministicなアプリ側処理で、保存済み記憶やローカル状態で確実に答えられるか判定。
3. 必要な範囲だけPrivateMemoryStore / KnowledgeStoreから検索。全履歴を毎回渡さない。
4. 出典・日付・確度・scopeを添えた短いコンテキストを作る。
5. ModelAdapterから利用可能な推論エンジンを選ぶ。
6. 出力を品質ゲートへ通す。空、制御トークン、極端な反復、入力言語と著しく異なる崩れ、長さ上限等を検出し、失敗は成功回答として保存しない。
7. 正常回答と出典を別々に保存。曖昧なら「分からない／調べる」を返す。
8. 共有記憶への追加・外部送信・操作実行は本人確認後に限る。

### 5-3. モデルを覚えさせるのではなく、必要な知識を渡す

個人の好き嫌い・継続方針は本人確認済みMemoryStoreへ、部活や機材等の知識はsource付きKnowledgeStoreへ保存する。生成のたびに該当範囲だけを渡す。これによりモデルを交換しても記憶が消えず、誤答を「モデルが学んだ事実」と誤認しにくい。

## 6. 次に進める試験と判断ゲート

### Gate 1：Apple On-Deviceの品質基準

- このブランチに作成した `trial0-zerochi-apple-shortcuts-probe.html` を既存PWA内で開く。
- ユーザーがShortcutsに `Trial Zero On-Device Probe` を作成し、Use ModelをOn-Deviceに固定。
- 固定プロンプト3件（日本語二択、日本語短文、英語二択）を一つずつ実行。
- 出力が正しいか、自然か、ネットワークなしで動くかを観察。
- On-Device未提供やApple Intelligenceが未設定なら止め、無理に変更しない。
- この試験は個体DB・Vault・既存モデルキャッシュへ触れない。

### Gate 2：PWAカスタムモデルの選定

Appleモデルの性能が不十分、あるいはユーザーが自分でモデルを選べることを優先する場合に限って行う。
- 第一候補: `onnx-community/Qwen2.5-0.5B-Instruct`（0.49B、29以上の言語に日本語を含む）。
- q4f16 ONNX主要重み: 483MB。その他の必要ファイルと総取得量を事前に確認。
- 第二候補: `onnx-community/Qwen3-0.6B-ONNX`。q4f16主要重み570MB。Qwen2.5より重い。
- 追加モデルは専用キャッシュキー（例 `trial0-qwen25-05b-v001`）と専用ページで分離。既存SmolLM2キャッシュは維持。
- 取得前に保存容量、必要ファイル数、通信量、失敗時の復帰策を表示。勝手に取得を開始しない。
- 最初は32トークン程度の単独ターン。成功後に64→128、複数ターン、履歴参照へ進める。

### Gate 3：ランタイムの再検証

- 現v0.9.5/0.9.6はONNX Runtime `1.31.0-dev.20260914` のplain WASMを使用。
- ONNX Runtime 1.32.0は2026-11-13公開。関連PRでAsyncify instrument範囲を減らす修正があり、現行dev buildのまま固定せず、Transformers.jsとの互換バージョンを合わせて比較。
- Transformers.js 4.3.0はSafari 26+ WebGPUサポートを追加。Safari 26はiOS上でWebGPUをサポートする。過去のゼロ出力を理由にWebGPUを全否定しない。
- CPU/WASMとWebGPUは別のcandidate page・別診断キーで1変数ずつ比較。既存モデルキャッシュを触らない。

### Gate 4：会話品質と継続性

- すべての言語品質テストは `contextPairs:0`、独立した単一ターンから開始。
- 日本語/英語の基礎プロンプトを固定。意味の正確さ、自然さ、指示従順、反復、回答文字数、時間を記録。
- 16トークンの安定性テストを「会話品質」として扱わない。
- 1回成功しただけで本番採用しない。初期化、連続2〜3ターン、ページ再起動、オフライン起動、履歴復元を段階的に検証。

## 7. 現在の作業成果

- 調査・設計専用ブランチ: `research/zerochi-japanese-model-evaluation-20261216`
- Apple Shortcut試験専用の作業ブランチ: `work/zerochi-apple-shortcuts-probe-20261216`
- ページ: `trial0-zerochi-apple-shortcuts-probe.html`
- 試験コードは個体IDの読み取りのみ。Vault、IndexedDB、モデルキャッシュへのアクセスなし。固定一般知識プロンプトしか送らない。回答は画面上で手動貼り付け、明示的コピー時のみ共有。
- CI: 8項目の静的・安全性チェックが成功（2026-12-16）。
- Pages公開前。既存のPWAへ追加する場合も、同じホーム画面PWAを維持し、Service Worker shell cache名のみ世代更新、旧cacheは削除しない。
- v0.9.6の実機結果を飛ばさず記録。SmolLM2-135Mは主会話モデル候補から除外。
- Qwenモデルはまだダウンロード・生成試験を行っていない。

## 8. 外部一次資料

- Apple Shortcuts: Use Apple Intelligence in Shortcuts (iOS 26 update log) — https://support.apple.com/en-ph/125148
- Apple Shortcuts: URL scheme to run shortcuts from browser — https://support.apple.com/ja-jp/guide/shortcuts/apd624386f42/9.0/ios/26
- Apple Foundation Models language support — https://developer.apple.com/documentation/foundationmodels/supporting-languages-and-locales-with-foundation-models
- Apple Foundation Models availability (A18 / iPhone 16 / iOS 26, AFM 2.1 Core from 26.4) — https://developer.apple.com/documentation/foundationmodels/detecting-available-apple-foundation-models
- Apple Foundation Models native framework — https://developer.apple.com/documentation/FoundationModels/
- WebKit Safari 26.0 adds WebGPU to iOS/iPadOS — https://webkit.org/blog/17333/
- Transformers.js releases / Safari 26 WebGPU support in 4.3.0 — https://github.com/huggingface/transformers.js/releases
- ONNX Runtime v1.32.0 release — https://github.com/microsoft/onnxruntime/releases
- Qwen2.5-0.5B-Instruct official model card — https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct
- Qwen2.5-0.5B ONNX q4f16 (483MB) — https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/blob/main/onnx/model_q4f16.onnx
- Qwen3-0.6B ONNX q4f16 (570MB) — https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX/blob/main/onnx/model_q4f16.onnx

## 9. 未解決・保留

- Apple Intelligence/Shortcutsの実端末On-Deviceモデルが、ユーザーの日本語タスクでどの程度自然か。
- Shortcuts起動がホーム画面PWAから成立するか、結果表示後に既存PWAへ復帰しやすいか。
- Apple On-Deviceを将来のゼロちに自然に組み込めるか。今回の手動橋渡しだけでは本番UXにならない。
- Transformers.js/ONNX Runtimeの安全な互換更新と、WebGPU再試験の具体的組合せ。
- Qwen2.5-0.5Bの総取得量・必要ファイル一覧・iPhone 16でのメモリ・速度・安定性。
- 完全オフラインの冷起動、Service Worker初回更新後の保持、長期保存の実機確認。
- モデル出力品質ゲートの誤検知率と適用境界。


## 10. 実装・公開ステータスの追記（2026-12-16）

- 最新版の試験ページは `work/zerochi-apple-shortcuts-probe-20261216` で管理。
- 最終ページHTML commit: `37db3e11d5a722d7a963a998af0e6778da40e560`。
- 静的・安全性テスト8件: GitHub Actions成功。run: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49688036973
- Pages公開ブランチ `trial0-v0.2.1-diagnostics` に反映。
- Service Worker shell cache: `trial0-phase0-shell-v13`。試験ページをprecache対象に追加。旧cacheは削除しない。
- index.htmlのナビゲーションにもリンク追加。
- GitHub Pages build/deploy run #61: success。https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49688094573
- 公開URL: https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-zerochi-apple-shortcuts-probe.html
- GitHub側の公開ブランチからHTML・index.html・sw.jsの内容を再取得し、ページ配置・ナビリンク・v13・precache設定を確認。web preview側はURL表示エラーとなったため、ブラウザプレビュー自体が動くことは未検証。Pagesのビルド・デプロイ処理は成功。
- まだ未確認なのはiPhone実機でのShortcuts作成・URL起動・On-Device応答品質。コード／公開成功を実機成功と混同しない。

この公開は既存PWAの同じドメイン・同じService Worker scope内の追加ページであり、新しいホーム画面PWAを作成しない。個体DB、暗号化Vault、個体ID、モデル重み、既存キャッシュには書き込んでいない。
