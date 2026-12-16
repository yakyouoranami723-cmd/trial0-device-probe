# ゼロち：日本語能力・モデル選定調査と次試験計画

作成日: 2026-12-16  
状態: 調査記録・未マージ  
基点: `work/zerochi-v096-plain-wasm-16tokens-20261216`

## 0. 現在地と作業上の注意

- 現行の実機試験ページは v0.9.6（通常WASM・生成上限16トークン）。
- v0.9.6は自動テストとPages公開が成功しているが、**実機結果はまだ未取得**。次の実機確認を飛ばした扱いにしない。
- v0.9.5ではSmolLM2-135M、WASM q4f16、明示指定した通常WASMで、モデル読み込み3,215ms・生成3,012ms・中断0件を記録した。1回の成功であり、安定性保証ではない。
- 既存の個体ID、IndexedDB、暗号化Vault、バックアップ形式、GLB、モデルキャッシュを削除・変更しない。
- v0.9.1〜v0.9.6のコードと診断名前空間は保持する。
- 追加モデルは既存モデルと別のキャッシュキー・別プロファイルに分離する。既存SmolLM2キャッシュを上書きしない。
- 追加モデルの大容量取得は、容量と通信量を事前表示し、ユーザーが明示的に開始するまで行わない。現在はQwen系のダウンロード・起動を実施しない。
- このブランチは調査文書専用。Pagesの公開ブランチには反映しない。

## 1. SmolLM2-135Mの適性に関する確認

現在のモデル:
`onnx-community/SmolLM2-135M-Instruct-ONNX`

公式モデルカードのLimitationsには、SmolLM2は「主として英語を理解・生成する」と明記されている。また、出力は事実性・論理性を保証しないと説明されている。

これはゼロちがサメを知っているかどうか以前に、現行モデルが日本語会話の土台として適切ではない可能性を示す。日本語プロンプトを追加しても、学習時に不足している日本語能力や知識を後付けできるわけではない。

確認元:
- https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct

## 2. 候補モデル

### 第一候補：Qwen2.5-0.5B-Instruct

- パラメータ数: 公式カード記載 0.49B。
- 公式カードで29以上の言語をサポートすると説明。列挙例に日本語を含む。
- ONNX CommunityにTransformers.js対応モデルが存在。
- ONNX q4f16ファイルは約483 MB。これは主要ONNXファイル単体のサイズで、tokenizer/config等を含む総取得量とは異なる。
- 現行SmolLM2の135Mよりモデル容量が大きくなるため、iPhone上の初期化時間・メモリ・実行速度を実機で検証する必要がある。
- Transformers.js上でONNXモデルを利用できることと、現行iPhone PWA + CPU/WASM構成で正常動作することは別。後者は未検証。

確認元:
- 公式モデル: https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct
- Transformers.js用ONNX: https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct
- q4f16ファイル: https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct-ONNX/blob/main/onnx/model_q4f16.onnx

### 第二候補：Qwen3-0.6B

- Qwen3公式資料では119言語・方言をサポートし、日本語を含む。
- ONNX CommunityのTransformers.js向けONNX版が存在。
- ONNX q4f16ファイルは約570 MB。
- Qwen3はThinking / non-Thinkingの切替を持ち、Qwen2.5よりチャットテンプレート設定を丁寧に検証する必要がある。
- モデルファイルがQwen2.5候補より約87 MB大きい。
- iPhone PWAでのWASM実行・メモリ・テンプレート適合は未検証。

確認元:
- Qwen3ドキュメント: https://huggingface.co/docs/transformers/model_doc/qwen3
- ONNX Community: https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX
- q4f16ファイル: https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX/blob/main/onnx/model_q4f16.onnx

## 3. 候補の暫定評価

| 評価軸 | SmolLM2-135M | Qwen2.5-0.5B-Instruct | Qwen3-0.6B |
|---|---|---|---|
| 日本語対応の公式説明 | 主に英語 | 29+言語、日本語を含む | 119言語、日本語を含む |
| ONNX / Transformers.js公開物 | あり | あり | あり |
| q4f16主要ONNXファイル | 現行キャッシュ済み | 約483 MB | 約570 MB |
| 現行iPhone PWA/WASM実機動作 | v0.9.5で動作 | 未検証 | 未検証 |
| 暫定判断 | 日本語用の本命から外す | まず比較する候補 | 次点・将来比較候補 |

暫定方針: **Qwen2.5-0.5B-Instructを最初の日本語モデル候補にする**。ただし、現時点で本採用はしない。日本語性能とiPhone実行性能の両方を実機で確認してから決める。

## 4. 試験を分離する

### A. 実行環境試験

まずユーザーの実機でv0.9.6を試す。
- 通常WASMを維持。
- 生成上限16トークン。
- 1回だけ生成し、完了・中断・再起動を記録。
- ここでは回答品質を評価しない。

### B. 現行SmolLM2の言語能力試験

v0.9.6の実機結果を確認してから実施する。
- 生成上限を回答評価に十分な値へ引き上げる（候補は64トークン。先に段階的安定性を確認する）。
- 日本語と英語で同じ意味の独立プロンプトを使用。
- 1回ごとに過去会話のコンテキストを含めない。現行 `contextPairs:1` の影響で比較が汚染されないよう、診断専用の入力経路を使う。
- system promptの言語も各テストの出力言語に合わせる。
- プロンプト、回答全文は診断メタデータに保存しない。利用者が画面上で回答を見て、必要なら手動で報告する。
- 実行時間、生成トークン数、出力文字数、完了・失敗・プロセス再起動だけを記録する。

解釈:
- 英語は成立し日本語だけ崩れる: 日本語理解・生成能力の不足を強く疑う。
- 両言語で回答不能・反復・無関係: モデル規模、指示追従、チャットテンプレート、モデル全体の能力を再評価。
- 両言語で短い事実回答が成立: 135Mモデルで可能な範囲を把握できる。ただし一般的な会話性能を保証しない。

### C. Qwen2.5候補の実機試験

ユーザーが約483 MBの主要モデルファイル取得を明示的に承認した後にだけ、独立ページを作る。
- モデルID: `onnx-community/Qwen2.5-0.5B-Instruct` または対応するONNXリポジトリを固定。
- 独立キャッシュキーを設定（例: `trial0-qwen25-05b-v001`）。
- 既存SmolLM2キャッシュは読み取り・削除・上書きしない。
- 起動前に必要ファイル一覧と合計バイト数を確認。事前表示なしのモデル取得は禁止。
- 初回は短い生成でモデル読み込み・1回の生成を確認。その後に日本語品質試験。
- 同一条件のプロンプトでSmolLM2と比較する。

## 5. 標準化する試験プロンプト案

言語能力と知識を分けるため、短い固定プロンプトを使用する。回答の正解はテスト後に人間が確認する。

- 日本語: 「サメの特徴を一つ、日本語で短く説明して。」
- English: “Describe one characteristic of sharks in one short English sentence.”
- 日本語の基礎事実: 「サメは魚類ですか。『はい』か『いいえ』で答えてください。」
- 英語の基礎事実: “Are sharks fish? Answer only Yes or No.”

各テストは独立した会話として送信し、1回のテストで他の設問の回答を履歴へ混ぜない。

## 6. 現時点の結論

1. v0.9.5は通常WASMでモデル読込・8トークン生成が完了。これは実行経路の前進を示すが、安定性の確証ではない。
2. v0.9.6（16トークン）は公開済み、実機試験待ち。
3. SmolLM2-135Mは公式に英語中心と説明されているため、日本語会話の主モデル候補としては不適。
4. Qwen2.5-0.5B-Instructを第一候補にする根拠は、日本語を含む多言語対応の公式説明、ONNX版、Transformers.js対応、q4f16ファイルの存在。
5. Qwen2.5の483 MBは主要モデルファイルのみ。必要ファイル全体の取得量や実行時メモリは別途確認が必要。
6. Qwen3-0.6Bはより広い多言語対応を持つ候補だが、より大きなq4f16ファイルとThinking設定の扱いから第二候補とする。
7. 新モデルはユーザーの許可前にダウンロードしない。既存の個体・Vault・キャッシュを変更しない。

## 7. 次の担当分担

- Assistant: v0.9.6のコード・公開状態を保持し、実機結果を受けて評価。必要なら独立した日本語能力比較ページとQwen2.5候補ページを実装。
- User: 現行v0.9.6を既存の正規PWAから1回だけ実行し、診断JSONを共有。追加モデルを取得する段階では、表示されたモデルサイズ・必要量を確認してから明示的に判断。
- Stop conditions: 個体ID不一致、既存5/5キャッシュの不一致、予期しない追加ダウンロード、生成中のページ再起動。発生時は再送せず診断を保存する。


## 8. v0.9.6実機結果（2026-12-16 09:38 JST）

ユーザーから受領した診断JSONを記録。

- PWA/個体認証: appVerified=true、standalone=true、personIdPrefix=841fdec3。
- モデル: SmolLM2-135M q4f16、modelDownloadAttempted=false。
- キャッシュ: 5/5、allCached=true。
- 実行経路: ONNX Runtime 1.31.0-dev.20260914-8d85527a0、plain `ort-wasm-simd-threaded.mjs/.wasm`、provider=wasm、asyncifyDisabled=true。
- モデル読み込み: 1,935 ms。
- 生成: 4,994 ms、maxNewTokens=16、outputChars=8。
- interruptions=0、modelLoads=1、modelGenerations=1。
- ページ再起動・モデルダウンロードは記録されていない。
- 最終状態の modelActive=true は、PROFILE.maxGenerationsPerLoad=2 のため1回生成後もモデルを保持する設計と整合。異常の証拠ではない。
- turns=9。生成完了の記録があるため、8文字の応答がVaultに保存されたと判断できる。ただし診断JSONは回答本文を含まないため、内容の妥当性はこのログ単独では評価できない。

### 重要な試験条件の汚染

v0.9.6のコードでは `contextPairs:1` とし、`contextMessages()` が直近の `state==='complete' && origin==='llm'` の会話1往復を生成プロンプトに含める。今回の `messages:4` は、system + 直前user/assistant + 今回user に合致する。

したがって、v0.9.6の「サメ」試験は完全な単独プロンプト試験ではない。前版で作られた短いAI回答が今回の応答へ影響した可能性がある。v0.9.6の生成完了は実行安定性の証拠として使えるが、日本語能力・サメ知識の評価データとしては分離しない。

### 次の修正条件

次の言語能力比較ページでは以下を必須にする。
1. `contextPairs:0` または診断専用の独立生成経路で、履歴を混ぜない。
2. 日本語・英語それぞれのsystem promptを言語に合わせる。
3. 各試験を独立した1ターンで実行。
4. 既存のVaultと会話履歴は保持し、参照しないだけにする。
5. 診断ログへプロンプト本文や回答本文を保存しない。
6. 16トークン上限では回答品質を評価しない。出力量を増やす場合は通常WASMの段階試験と分けて管理する。

ユーザーから実際に表示された8文字の回答本文をまだ受け取っていないため、回答が誤答・文字化け・反復のいずれだったかは未判定。


## 9. スクリーンショットによる回答品質確認（2026-12-16）

ユーザー提供のv0.9.6画面で、次の3回答を確認した。
- 「今日線�」
- 「元気語」
- 「焼魚問題一：(1」

最後の回答はv0.9.6の診断JSONの `outputChars:8` と一致する。質問「サメの特徴をひとつ教えて」に対し、内容的に無関係または意味不明な出力であり、通常の会話品質として不合格。ユーザーはこれを「かなりおかしい」と報告。

### 判定

- 生成処理が正常終了したこと（runtime / execution success）と、生成内容が自然で正確であること（language / instruction quality）は完全に別。
- v0.9.5/v0.9.6でWASM実行経路は完了するが、SmolLM2-135M-Instructは日本語会話モデルとしては不適格と判断し、主モデル候補から外す。
- 現行モデルカードのLimitationsは「SmolLM2 models primarily understand and generate content in English」と明記する。https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct
- 135Mモデルの日本語能力だけでなく、非常に小さいパラメータ規模による指示追従・意味的一貫性の制約も疑う。サメに関する知識がないという個別事象に限定しない。

### チャットテンプレートの追加確認

- 元の公式 `HuggingFaceTB/SmolLM2-135M-Instruct/tokenizer_config.json` にはChatML形式の `chat_template` が含まれる: https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct/blob/main/tokenizer_config.json
- 実際に使用している `onnx-community/SmolLM2-135M-Instruct-ONNX/tokenizer_config.json` にも、同内容の `<|im_start|>role ... <|im_end|>` + assistant generation prompt のchat_templateが含まれる: https://huggingface.co/onnx-community/SmolLM2-135M-Instruct-ONNX/blob/main/tokenizer_config.json
- よって、スクリーンショットの異常回答を単純な「chat_template欠落・不一致」で説明する証拠は見つからなかった。少なくともtemplate自体は正しい形式。
- v0.9.6の `contextPairs:1` によって過去の不自然な回答を入力へ混ぜる点は別のテスト汚染要因。今後のモデル比較では `contextPairs:0` の独立single-turnテストを採用する。

### 次の方針

1. SmolLM2の通常会話品質をこれ以上チューニングして主モデルに仕立てようとしない。v0.9.5 plain-WASMの実行経路検証用としてのみ保持。
2. v0.9.6の実機結果を「16トークン生成完了、約4.99秒、中断0」としてランタイム検証として記録。
3. 次の主モデル候補はQwen2.5-0.5B-Instruct。追加取得前にモデル全ファイルの合計サイズを再確認し、別キャッシュキーと明示操作を用意する。
4. Qwenの実機試験は単一ターン、短い日本語基礎質問から始め、回答品質を確認してから継続会話・長文へ進める。
5. 既存の個体・Vault・SmolLM2キャッシュと過去候補のデータを変更しない。


## 10. 前提再監査の追記・2026-12-16

従来の「次の主候補はQwen2.5-0.5Bをダウンロードして試す」という手順を見直す。Qwenは過去v0.5.1でキャッシュ読み取りだけ行い、実機生成は成功未確認のため、次に大容量を取るのは早い。

新たにApple ShortcutsのOn-Deviceモデル経路を先に比較する。Apple公式資料で確認した内容:
- iOS 26のShortcuts更新にはApple Intelligenceの「Use Model」アクションがある。
- iPhone 16 (A18)はiOS 26のFoundation Models対応表に掲載。iOS 26.4以降はAFM 2.1 Core。
- Apple Foundation ModelsのオンデバイスモデルはApple Intelligence対応言語を扱い、日本語を含む。
- ShortcutsのURLスキームはWebブラウザから起動でき、固定テキストを入力として渡せる。
- 「On-Device」モデルは簡単な要求をネット接続なしで処理する選択肢。Cloud / Extension Modelと区別して選ぶ。

試験器:
- `trial0-zerochi-apple-shortcuts-probe.html`
- 新ブランチ `work/zerochi-apple-shortcuts-probe-20261216`
- 固定プロンプト3件: 日本語二択、日本語短文、英語二択
- 個体IDマーカーの読み取りとPWA起動判定のみ。IndexedDB/Vault/モデルキャッシュへ触れない。
- 自由入力や個人情報をShortcutsへ渡さない。結果は手動で貼る。URL callbackで回答本文をHTTPSサーバーへ返す方式は採用しない。
- Node静的テスト8件をGitHub Actionsで全件成功。実機動作は未検証。Pages公開前。

新しい設計文書:
- `ZEROCHI-RESET-ARCHITECTURE-AND-OPTIONS-20261216.md`
- Model-neutral core、Memory/Knowledge/History/Identity/Avatar/ToolBroker/ModelAdapterの分離、RAG、Apple on-device/ONNX-WASM/WebGPU/Native/Hybridの比較、Gate形式の試験順序を記録。

本試験の優先順位は、Apple on-device基準 → その結果を見て必要ならQwen2.5の独立キャッシュ試験。既存Qwen重みを含む大容量ファイルは、合計サイズと保存余裕を表示するまで取得しない。この方針は従来のQwen第一候補案より新しいため、今後はこの追記と再設計文書を優先する。


## 11. Apple On-Device比較プローブの公開完了（2026-12-16）

- 試験ページ: `trial0-zerochi-apple-shortcuts-probe.html`
- 目的: Apple IntelligenceのOn-DeviceモデルをShortcutsから呼び出し、SmolLM2日本語品質の比較基準を取る。
- 固定プロンプト3件: 日本語のはい/いいえ、短い日本語説明、英語のはい/いいえ。
- 入力は固定一般知識のみ。個体IDは既存PWA marker一致確認に読み取り使用するだけ。個体Vault/IndexedDB/Model cacheにアクセスしない。
- 回答はショートカットからクリップボードへコピーし、ユーザーがPWA画面へ手動で貼る。回答本文はURLクエリや外部サーバーへ返送しない。
- iPhone実機でのショートカット作成・動作・回答品質は未確認。公開済み＝端末動作済みではない。
- 自動テスト8件成功: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49688036973
- Pages deploy success: https://github.com/yakyouoranami723-cmd/trial0-device-probe/actions/runs/49688094573
- Public URL: https://yakyouoranami723-cmd.github.io/trial0-device-probe/trial0-zerochi-apple-shortcuts-probe.html
- Pagesの `index.html` にリンク追加、`sw.js` を `trial0-phase0-shell-v13` へ更新し、ページをprecache対象に追加。旧shell cache / ONNX model cache / individual vaultは削除していない。

この方法は評価用の人手を介した橋渡しであり、完成したゼロち統合アダプターではない。現時点の次作業はユーザーがShortcutsを一度作成し、On-Deviceモデルで3つの固定プロンプトを実行すること。その結果を見て、Qwenの大容量取得やWebGPU再検証へ進むか決定する。
