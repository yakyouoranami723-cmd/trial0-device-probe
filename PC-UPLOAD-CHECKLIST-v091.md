# PCアップロード手順｜Zerochi.glb（Trial Zero Core v0.9.1）

このファイルは、iPhoneで失敗したGLBアップロードをChromebook / PCで再実施するための手順です。アップロード先を間違えないことを優先します。

## 目的

Pages公開ブランチに、正式採用済みの `Zerochi.glb` を原本のまま1つ追加する。

- Repository: `yakyouoranami723-cmd/trial0-device-probe`
- 対象branch: `trial0-v0.2.1-diagnostics`
- 保存場所: リポジトリのルート直下
- ファイル名: `Zerochi.glb`
- アップロード対象: ZIPではなく、展開後のGLB単体

## 重要：mainへコミットしない

GitHubのアップロード画面で、ブランチが必ず `trial0-v0.2.1-diagnostics` になっていることを確認してください。

Commit欄の選択肢は次のとおりです。

- 選ぶ：現在の `trial0-v0.2.1-diagnostics` branchへコミット
- 選ばない：`main` branchへ直接コミット
- 新規branch / PR作成も今回は不要

既存の `3D-light` ファイルは別のHTMLなので、削除・変更しないでください。

## 手順

1. GitHubで `yakyouoranami723-cmd/trial0-device-probe` を開く。
2. branch selectorから `trial0-v0.2.1-diagnostics` を選ぶ。
3. リポジトリのルートにいることを確認する。新規フォルダは作らない。
4. `Add file` → `Upload files` を選ぶ。
5. 正式採用版の `Zerochi.glb` 単体を選択する。
6. ファイル名とサイズが下記の期待値に一致することを確認する。
7. Commit対象branchが `trial0-v0.2.1-diagnostics` で、`main`ではないことを再確認してコミットする。

## 照合値

- Expected size: `2,193,252 bytes`
- SHA-256: `bc3c237f9384c449a17c3683bcec60b0aa2c4e96205806e76cd6ee2272a08021`
- Git blob SHA-1: `615959a006ec4cc66f90081c21c0bff7bd40cd75`

GitHubでアップロード後、こちらでGit blob SHA-1とサイズを照合します。両方一致した場合のみ正本として合格にします。SHA-256も可能な経路で再確認します。

## 今回は行わない操作

- `main`へのコミット、branch merge、PR作成
- `index.html` / `sw.js` / `manifest.webmanifest` の変更
- `Zerochi.glb` の改名、再書き出し、圧縮、変換
- ZIPファイル自体のアップロード
- `3D-light` の削除
- `trial0-zerochi-core-v091.html` のアップロード（GLBのSHA照合後にこちらで追加する）

## アップロード後

作業が終わったら「GLBをアップロードした」と伝えてください。こちらでbranchの最新コミット、ファイルパス、サイズ、Git blob SHAを確認してから、v0.9.1 HTMLの配置に進みます。
