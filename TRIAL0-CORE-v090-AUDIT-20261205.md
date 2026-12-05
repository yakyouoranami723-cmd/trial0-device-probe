# Trial Zero Core v0.9.0 — 検査記録

- 検査日: 2026-12-05 JST
- 対象: `trial0-zerochi-core-v090.html` と採用済み `Zerochi.glb`（Library原本）
- 作業ブランチ: `work/zerochi-core-v090-integration-20261205`
- 基点: `trial0-v0.2.1-diagnostics` の既存HEAD
- 状態: 静的・暗号処理検査済み / iPhone実機未検証 / 公開ページ未接続

## GitHubへの反映状態

- Core HTMLをこの独立作業ブランチへ追加し、GitHubから再取得して内容を確認した。
- `main` と既存の `trial0-v0.2.1-diagnostics` は変更していない。
- このブランチに現在含まれるのはCore HTMLのみ。GitHub連携の書き込み操作はUTF-8テキスト用で、手元のGLBバイナリをそのままアップロードする手段がないため、`Zerochi.glb` は未配置。
- GLB原本は保持している。SHA-256: `bc3c237f9384c449a17c3683bcec60b0aa2c4e96205806e76cd6ee2272a08021`。サイズ: 2,193,252 bytes。
- 作業ブランチがGitHub Pagesの公開元であることは未確認。既存Pages設定も変更していない。

## こちらで実行した検査

| 検査 | 結果 | 備考 |
|---|---|---|
| Import MapのJSON | PASS | Three.js 0.160.1 |
| Core JavaScript構文 | PASS | Node.js `--check` |
| HTML ID重複 | PASS | なし |
| 静的DOM ID参照 | PASS | 未定義IDなし |
| AES-GCMローカル鍵設定 | PASS | AES-256-GCM / non-extractable指定 |
| PBKDF2バックアップ設定 | PASS | SHA-256 / 310,000 iterations |
| バックアップ暗号化 | PASS | AES-256-GCM / AADあり |
| モデルキャッシュ未完了時の取得停止 | PASS | 新規取得しない処理を確認 |
| 推論前のpending保存 | PASS | 送信前保存の処理順を確認 |
| 1起動あたりの生成上限 | PASS | 最大2回 |
| 診断JSONの会話本文除外 | PASS | 出力対象の静的確認 |
| Firebase / Light・Oto連携未接続 | PASS | SDK・DB連携コードなし |
| 基本的な秘密情報パターン検査 | PASS | 既知パターン一致なし。完全なセキュリティ監査ではない |
| GLBヘッダー・サイズ | PASS | glTF 2.0 / 宣言長と実サイズ一致 |
| GLBチャンク境界 | PASS | ファイル末尾まで整合 |
| GLB JSON・リグ・アニメーション | PASS | Mesh 13 / Joints 27 / Float・Swim・Greet |
| GLB SHA-256 | PASS | 保存済みREADMEの値と一致 |

暗号処理はCoreから抽出した実関数をNode.js WebCryptoで実行し、ローカルデータの暗号化／復号、バックアップの正常復号、誤パスフレーズ拒否、暗号文改変拒否を確認した。

## 未実施・未確認

1. iPhone Safari / ホーム画面PWAでの実際の起動、IndexedDBの永続性、非抽出CryptoKeyの保存と再読込。
2. iPhoneでの暗号バックアップのファイル保存・復号・復元。
3. Transformers.jsの既存キャッシュ認識、WASMモデル起動、日本語入力、応答時間、2回制限。
4. Three.js / GLTFLoaderによる実際のGLB描画、Float / Swim / Greet再生、WebGL負荷。
5. GitHub Pagesの公開元ブランチと、作業ブランチの公開可否。
6. WebKitのメモリ中断再現性。原因は未確定。

ブラウザー自動テストはローカルHTTPとfile URLが実行環境の管理者ポリシーで遮断されたため、Playwrightによる実ブラウザー試験は実行できていない。これはCoreの不合格ではなく、検査環境側の制約として記録する。

## 次に行うこと

1. GLBを同じ作業ブランチへバイナリとして追加する。
2. GitHub Pagesで既存ホーム画面PWAと同一オリジン・同一保存領域のまま開ける経路を確認する。main、Service Worker、manifest、既存モデルキャッシュは変更しない。
3. iPhoneでREADME指定の順序に従い、初期化 → 会話 → 記憶 → リロード → バックアップ → 3D → 1〜2回推論 → 診断JSONを実施する。
4. 実測結果と静的検査結果を分けて記録する。

**この記録は完了宣言ではない。Core v0.9.0のiPhone実機合格を示すものではない。**
