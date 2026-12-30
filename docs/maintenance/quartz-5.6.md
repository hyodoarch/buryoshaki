# Quartz 5.6.0 移行記録

## 検査用の起動

Node.js 24 と Git を使用する。サイトのルートで実行する。初回の依存関係取得、外部画像などの取り込みには通信が必要。`public`、`offline-site`、`.quartz-cache/preview` はそれぞれ再生成される専用の出力先。

```sh
npm ci
npx quartz plugin install
node scripts/preview.mjs
```

[通常版のプレビュー](http://127.0.0.1:8056/) はこのPC内だけで使用する。SPAの遷移確認用。ポップオーバーはサイト設定で無効。Ctrl+C で終了し、変更後は再起動する。`npx quartz build --serve` でも広告枠と解析を停止する。

```sh
npx quartz build --offline --output offline-site
```

`offline-site/index.html` を直接開く。別の場所に移す場合はフォルダーごとコピーする。内部リンクはHTMLへ移動し、SPA、先読み、ポップオーバー、広告、解析は使わない。外部サイト、動画などの埋め込みは接続が必要な場合がある。通常ビルドの `public/index.html` は直接開かない。

## 仕様と実装

- 基点は無聊写記 `16a9ac52` と [Quartz v5.6.0](https://github.com/jackyzha0/quartz/releases/tag/v5.6.0)（`c133b795`）。旧版に集約プラグインを入れた比較用ビルドと、本体を更新したビルドを分けた。
- 公式パッケージは npm と `package-lock.json` で管理する。無効だったテーマの取得設定を除去。移行時は公開9件を `quartz.config.yaml` の repo、subdir、name で選び、`quartz.lock.json` で [Quartz5Plugins の 969a668](https://github.com/hyodoarch/Quartz5Plugins/commit/969a6681d2b28ed09c8721c517efdc9c16bb2f20) に固定した。`plugins/article-end-ad` はサイト固有のJavaScript実装で、このサイトと一緒に管理する。型定義がないため型出力のスキップ表示が出る。
- 更新時は別の作業コピーで設定と取得先を確認する。`npx quartz plugin install --from-config --dry-run` で削除対象も確認してから再解決し、各プラグインのコミット、差分、表示を検査する。subdir の既存キャッシュは別のコミットでも再利用されることがある。固定版を変更したら新規コピーで確認するか、生成済みの `.quartz/plugins` を退避してから取得する。再現するだけなら `--from-config` を付けない。`.quartz/plugins` は再生成物。Actions は両ロックファイルをキャッシュキーに使用し、旧パッチを適用しない。
- 変換順は GFM 30、Obsidian 40、単画像キャプション45、リンク処理・コード着色60、画像グリッド70。従来の改行と段組みを維持するため `strictLineBreaks` と `blockWrappers` は無効。画像ラッパーの違いはプラグインと `custom.scss` で吸収する。
- `quartz.ts` で Explorer の固定順、非表示項目、最近のノートの条件、旧 `tags.html` から一覧への転送を管理する。`Head.tsx` の記事メタデータ、構造化データ、404の戻り先、日本語表示、端末別の解析除外を維持。型名の衝突は共通インデックスで重複する型の再エクスポートを避けて対処した。Windows ではファイルを直接開いた際の検索結果がドライブ直下を指さないよう `quartz/util/offline.ts` を補正した。
- 旧 `post/2005` と `post/2010` の2記事は aliases で転送を維持した。Movable Type と MODx のコード例、朝の家の見出しとタグ、再生可能エネルギー記事の壊れたNEDOリンクを補正した。外部PDFの提供継続は未確認。フッターの /About は実在する /about に合わせた。オフラインで添付画像を開くリンク19件に .html が付かないようページと添付を区別した。

## 2026-12-30 単画像キャプションの更新

[旧版の報告 #1](https://github.com/hyodoarch/quartz-image-captions/issues/1) と [修正提案 #2](https://github.com/hyodoarch/quartz-image-captions/pull/2) を受け、`quartz-image-captions` だけを [0.2.1（86d9ed5）](https://github.com/hyodoarch/Quartz5Plugins/commit/86d9ed587c8640eeb09375ffae22fb181dd5e1f0) に更新した。ほかの8件は `969a668` を維持。既定の実行順が45になり、サイトの明示設定と一致する。Obsidian が span で囲んだ単独画像にリンク付きの説明を表示し、文中の画像では代替テキストに内部の識別子を残さない。

検証コピーで `npx quartz plugin install quartz-image-captions --latest --dry-run` を確認し、対象だけを更新する。再現時は新規コピーで冒頭の固定版取得手順を使う。Quartz 5.6.0 の通常版とオフライン版で各713ページ、キャプション35件、内部リンク14,358件を照合した。代表3記事の画像と説明文の配置を幅390pxと1440pxで比較した。

## 再検査

```sh
npx quartz build
npx quartz build --offline --output offline-site
npx tsc --noEmit
node --import tsx --test quartz/cli/local-plugin-path.test.js quartz/plugins/loader/gitLoader.local.test.ts quartz/cli/plugin-index.test.ts quartz/util/offline.test.ts quartz/util/offlineAssets.test.ts
node scripts/verify-migration.mjs ../baseline/public ../grouped/public
node scripts/test-adsense.mjs
node scripts/test-offline.mjs
node scripts/test-mobile-menu.mjs
```

比較スクリプトの第1引数は旧5.0の出力、第2引数は集約のみ適用した5.0の出力（省略可）。同じ記事集合を使う。広告テストには公開用ビルドを使い、外部送信をテスト内で遮断する。ブラウザ検査には Playwright と Chromium が必要。外部環境の Playwright を使う場合は `PLAYWRIGHT_MODULE` にモジュールの絶対パス、Edge を使う場合は `PLAYWRIGHT_CHROMIUM_EXECUTABLE` に実行ファイルを指定する。

| 検査 | 移行時の結果 |
| --- | --- |
| 集約のみ | HTMLのパスと article 要素が旧版と一致 |
| 通常・オフライン | 旧HTML 712件を維持し、Excalidrawのタグページを1件追加。キャプション35件が旧版と一致。下書き12件のHTMLなし。各版14,358件の内部リンクの出力先を照合（ページ内アンカーと外部URLは対象外） |
| 公開用ビルド | 正規化した旧サイトマップ708 URLを維持し、同タグのURLを追加。検索索引の tags と tags/index は後者に一本化。RSS、CNAME、ads.txt を確認 |
| 広告 | 対象273件、オフライン0件。SPA遷移、検索、解析除外、画面幅を模擬通信で検査 |
| オフライン | 通信を遮断したEdgeで検索からの遷移、タグ一覧、画像説明、Canvas、グラフの初期化を確認 |
| スマホメニュー | 通常・オフラインで320、390、800pxの全画面表示と開閉、801pxへの切り替え、メニューからのページ移動を検査 |
| 型・単体検査 | TypeScript と関連テスト26件が成功 |

`npx quartz plugin doctor` は graph-ja、backlinks、recent-notes を重複として3件のエラーにする。ビルドも同じ3件を警告する。前2件はPCの右欄とモバイルの本文下、最近のノートはトップ・404とその他で配置を変えるために残した。診断を通すためだけに片方を削除しない。

5.6では Explorer の開閉状態は親の `.explorer` が持ち、`.nav-files-container` は子の一覧に付く。`custom.scss` は親の `.collapsed` を参照する。PC用開閉ボタンは非表示のため、`componentResources.ts` で800pxの境界を越えた際にPCは展開、モバイルは折り畳みに戻す。ブレークポイント変更時は両方を確認する。

## 公開前後の目視

1. PCとスマートフォン幅でトップ、記事、404の右欄と本文下を確認。グラフ、バックリンク、最近のノートが二重表示されないこと。
2. 写真のキャプションと段組み、カード、Canvasの接続線、Excalidraw、ダーク表示を確認。
3. 検索から記事を開き、戻る、タグ一覧、旧ブックマークを確認する。オフラインでも記事へ移動できること。

`v5` への push で Pages が更新される。目視と公開の承認後にのみ反映する。公開前は `v5` をそのまま利用できる。公開後に重大な不具合があれば公開時のマージと親を確認し、承認を得て取り消しコミットで戻す。本番の表示、広告、解析除外、Search Console 確認用ファイルを確認してから旧リポジトリの案内更新とアーカイブを別途判断する。
