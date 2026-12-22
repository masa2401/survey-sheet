# 引き継ぎ

最終更新：2026-12-22

## 現在地

- 今回の作業のゴールは、Spring Boot 版を OSS として配布するところまで。段階1〜4は終わり、#6 で `main` にマージ済み。今は段階5
- 段階2（設問の定義の形と、JSON Schema の作成）は完了し、`main` にマージ済み（#3）
  - スキーマは `schema/`、スキルシートのサンプルは `surveys/skill-sheet/` にある
  - VS Code でのスキーマのキーワードの効き方も確認済み
- 段階3と4の、API の形とデータの持ち方に関わる検討は、ひととおり終わった
- 役割分担の方針（フロントは表示と状態の管理だけ。`ROADMAP.md` の「役割分担」）が決まった
- 定義の API（`GET /api/survey`）を、Spring Boot 版で作った
  - 起動時の読み込み・検証・番号・バージョン・表示設定の既定値と、間違いがあれば起動を止める処理
  - 処理は `service/definition/` の普通のクラス、Spring とつなぐのは `DefinitionService`、エラーの表示は `StartupFailureAnalyzer`
  - アイコン：`IconService`（アイコンの名前から URL を作り、SVG を読む）、`IconController`（`GET /api/icons/{style}/{fileName}`）。定義の API は、アイコンの URL を `icons`（`app`・`groups`）で返す
    - Font Awesome の SVG とライセンスは、`pom.xml` の `maven-dependency-plugin` でビルドのときに取り込む（`font-awesome.version`）
    - 名前の一覧は `schema/icons.schema.json`。`font-awesome.version` を上げるときは一覧も直す（`IconSchemaTest` が一致を確かめる）
  - `schema/` は `pom.xml` のリソースでクラスパスに取り込み、開発の compose は `schema/`・`surveys/` をマウントする
  - 本番の `Dockerfile` のビルドの `context` は、リポジトリ直下（`deploy.yml` も同じ）
- シートの API（土台・CSV・PDF の単位）を、Spring Boot 版で作り終えた
  - 入口は `SheetController`、保存・照合・期限の確認は `SheetService`、定義との照合と文言つきの回答の組み立ては `service/sheet/AnswerAssembler`（普通のクラス）
  - 同時に届いた同じ冪等キーは、`SheetRepository.insertIfAbsent`（`ON CONFLICT DO NOTHING`）で1行にまとめる
  - 共有・描画役が開く・ダウンロードの URL は `SheetUrls`（すべて `PUBLIC_URL` と `PDF_PAGE_URL` から作る）、本文の上限は `config/RequestBodyLimitFilter`、エラーの応答は `GlobalExceptionHandler`
  - CSV：ファイル名は `service/sheet/SheetFileName`（PDF と共用）、中身は `service/sheet/SheetCsv`（どちらも普通のクラス）。シートの確認と日付は `SheetService.csv`
  - PDF：依頼・状態・ダウンロードは `SheetPdfService`、Gotenberg への依頼は `service/pdf/GotenbergPdfRenderer`（`PdfRenderer` の実装）、待ち行列は `config/PdfConfig` の `pdfExecutor`、PDF の行は `SheetPdf`・`SheetPdfRepository`
  - V1 は `V1__create_sheets.sql` に作り直した（`sheet_pdfs` も含む）。V1 を変えたので、開発環境は DB のボリューム（`survey-sheet_pgdata`）を消してから使う
  - 開発の compose に、Gotenberg（`gotenberg/gotenberg:9.12.0-chromium`。ポートは公開しない）と、`TZ`・`PDF_PAGE_URL`・`GOTENBERG_URL` を書いた（反映には、バックエンドのコンテナの作り直しが要る）
    - Gotenberg の起動と、`--chromium-allow-list` の効き方（一覧の外は 403）は確認済み
    - Gotenberg の `--chromium-max-queue-size` は既定（上限なし）のまま。同時に頼む数は、バックエンドが6以下に抑える
    - Gotenberg のメモリの上限は、仮に 1G
    - Gotenberg 9.12 では、CSS のマスクで描いたアイコンは PDF に出る。`printBackground=false` でも背景色が印刷されるので、`ResultPage.vue` の枠に `print:bg-transparent` を付けて消している
  - 回数制限・信頼するプロキシ・`API_PUBLIC_URL`・CORS の設定は消した
- バックエンドのテストは、`./mvnw test` で通ることを確認済み（155件）
- バックエンドのパッケージは `com.surveysheet`
- フロントの改修は、4つの単位（「進め方」）がすべて済んだ
  - 定義の読み込み：型は `types/definition.ts`、API を呼ぶのは `utils/api.ts` の `fetchDefinition`、置き場所は `utils/definition.ts`
  - `main.ts` は、読み込み → タブの名前 → pinia → バージョンの確認（`utils/versionCheck.ts` の `checkVersion`）→ ルーター → マウントの順
  - `index.html` の `<title>` と読み込み中の表示、失敗の画面（`components/LoadErrorPanel.vue`）、ヘッダーの `appName` とアイコンを作った
  - 固定の文言は `data/texts.ts`（`createTexts(scale)`）と `composables/useTexts.ts`。画面の分はすべて移した
  - 管理者が指定するアイコンは `components/SurveyIcon.vue`（URL を CSS のマスクで文字色の単色として出す）。ヘッダー・TOP・回答ページ・結果ページで使う
  - 固定のアイコンは Font Awesome にまとめ、`@lucide/vue` を外した。使うアイコンは `main.ts` の `library.add` に登録し、大きさは `text-*` で決める（`size-*` は効かない）
    - `components.json` の `iconLibrary` は `lucide` のまま。shadcn-vue の部品を足したときは、中のアイコンを Font Awesome に替え、`cn` は `@/lib/utils` のものを使う
  - ストア（`stores/useAnswerStore.ts`、ID は `'answer'`）は、`userName`・`selectedGroupIds`・`checkedItems`・`version`・`idempotencyKey` を持つ。項目のキーは `itemKey()`（`グループの id:設問の番号:項目の番号`）
  - ガード（`router/index.ts`）：`versionResetGuard`（バージョンを戻したら TOP へ。共有ビューは除く）、`visibleGroupsGuard`（回答ページに表示するグループが無ければ TOP へ）、`requiresAnswersGuard`（評価まで済んだ項目が無ければ、結果ページから TOP へ）。`ROUTES` は `router/routes.ts`
  - 開発の環境は、Vite のプロキシで `/api` を中継する（`API_PROXY_TARGET`）。開発の compose のフロントに `API_PROXY_TARGET=http://backend:8080` を書いた
  - 結果ページ（`ResultPage.vue`）：自分の結果は `previewSheet`、共有ビューは `fetchSheet` の応答を表示する。型は `types/sheet.ts`、API に送る形は `utils/sheetRequest.ts` の `toRequestGroups` で作る
    - アイコンの画像を読み終えてから（`utils/images.ts`）、`data-pdf-ready` を付ける
  - 保存（`composables/useSheetSave.ts`）：冪等キーつきで送り、422 の送り直しと 409 の読み込み直しも受け持つ。CSV・URL 共有・PDF のボタンは、この処理を通す
    - `ShareMenu.vue` が保存の前後に `save`・`saved` を送り、`ResultPage.vue` が `EditableNameHeading.vue` の `commitDraft`（入力中の名前の確定）と `lock`（固定）を呼ぶ
    - 409 は、`utils/versionCheck.ts` の `restartWithNewVersion` でページを読み込み直し、起動時のバージョンの確認で TOP へ戻す
  - CSV と PDF は、バックエンドが返す URL を、結果ページのまま開いてダウンロードする（`utils/download.ts`）
  - PDF の状態は `composables/usePdfStatus.ts`。頼む操作は `request` の1つで、失敗の後も同じ操作でやり直す
  - URL のダイアログは `ShareUrlDialog.vue`、コピーは `utils/shareUtils.ts` の `copyFromInput`（標準の方法が使えないときは、入力欄を選択してコピーする）
  - 「トップへ戻る」のメニューと、やり直しの確認は `ReturnMenu.vue`
  - 単体テストの定義は `src/testing/definition.ts`（`testDefinition`）、文言つきの回答は `src/testing/sheet.ts`（`testSheetGroups`）
  - フロントの単体テストは、すべて通ることを確認済み（295件）
  - 開発の compose と Playwright で、TOP から結果ページまでの流れ、CSV・URL 共有・PDF、名前の固定、共有ビュー、期限切れ、409 と 422、組み立ての失敗を確かめた
    - URL のコピーは、Chromium と WebKit（`localhost` と HTTP の LAN アドレス）、Firefox（HTTP の LAN アドレス）で確かめた。実際の Safari では、まだ確かめていない。iPhone は確かめる端末が無い
    - PDF は、ライトモードで描かれ、グループのアイコンも出る。49項目に回答したシートで、約 0.6MB
  - e2e（`vue-frontend/e2e/`）は、API をモックで代替する。モックは `mocks.ts`、テスト用の回答は `testData.ts`（`buildAnswer`）
    - 定義・アイコン・組み立ての API のモックは、`fixture.ts` が全テストに当てる。保存・PDF・共有リンクのモックは、使うテストで当てる
    - モックしていない `/api` は、通信エラーになる
    - ファイルの保存は、`download` イベントではなく、ファイルの URL への要求で確かめる（WebKit は、モックした応答をダウンロードとして扱わない）
    - Chromium・Firefox・WebKit で、すべて通ることを確認済み（41件。クリップボードの中身を読む1件は Chromium だけ）。`main` の CI でも、Chromium・Firefox・WebKit とも通る（PR では Chromium だけが動く）
  - 型チェックのエラーは0件
- まだ動かないもの
  - `capture/`（README 用の動画の撮影）。型と `data-slot` は合わせたが、操作の手順が古い
- 決定済み（`DECISIONS.md`）
  - 定義の API の形（パス・`selectable` のフラグ・`limits`・値が無い項目は `null`）。表示設定は既定値を当てて返す
  - シートの API と DB の形（組み立て・URL 共有・PDF 生成・CSV・読み出しのパス、冪等キー、応答の形、エラーの `type`、期限、公開の URL、本文の上限、テーブルと列の名前）
  - 自分の結果ページの流れ（組み立ての API で表示し、URL 共有・PDF・CSV を押したときに保存する）、組み立てに失敗したときの表示、下のボタンとやり直しの確認、URL のダイアログ、PDF の自動ダウンロード
  - PDF の構成（描画役は Gotenberg だけ、描画役が開く URL、状態の持ち方、PDF がまだ無いときの 404、`sheet_pdfs`、同時に頼む数と待ち行列）。生成は PDF のボタンを押したときに始める。背景は印刷しない
  - フロントの読み込みと状態（読み込みの場所、タブの名前、読み込み中の表示、失敗したときの表示、定義の API の応答の置き場所、型の名前、API の呼び方、回答の状態の形、タブの間で同期しないこと、バージョンの確認）
  - 画面の固定の文言（`texts.ts` の形、関数で文を作る書き方、尺度の名前を差し込む6つの文）
  - アイコン（`appIcon`・`groupIcons`。Font Awesome のクラス名の形で指定し、既定値は無し）
  - CSV はバックエンドで作る。星の表示と凡例はフロントで作る
  - CSV と PDF のファイル名（表示設定の `fileName` を共用、`Content-Disposition` の形、使えない文字の置き換え）、CSV の BOM、時間帯（`TZ`）
  - 名前の上限は管理者が設定する。管理者に渡す設定ファイルは `config.json`
  - 定義ファイルの検証とエラーの一覧の形
  - 配信は同一デプロイだけ。公開デプロイは、とりあえず考えない
- `deploy.yml` は手動実行のみ。本番のデプロイ先は未設定
- `main` はブランチ保護済み（PR 必須、必須チェックは `ci-result`）
- Dependabot は alerts と security updates を有効にしている。version updates は GitHub Actions だけ（`dependabot.yml`）

## 進め方

- 段階5を進めている。作業の分け方と順番は、これから決める（「段階5で確かめること」の1）

## 完成形のイメージ（段階5を終えた時点）

- 管理者から見た流れ
  1. リリースごとに、設定ファイル一式（`compose.yaml`・`.env.example`・`config.json`・`schema/`・`surveys/` のサンプル2種類）を受け取る。アプリのイメージは、compose がコンテナのレジストリから取ってくる
  2. 導入手順書（`README.md`）を読み、`surveys/` のサンプルを複製して `survey.json` と `display.json` を書く。エディタで、スキーマの候補とエラーの波線が出る
  3. `.env.example` を `.env` に複製して `PUBLIC_URL` などを書く。名前の文字数の上限とシートの期限の日数は、`config.json` で変える
  4. 検証コマンドで定義ファイルを確かめる。起動時と同じ形のエラーの一覧が出る
  5. `docker compose up` で、アプリ・DB・Gotenberg が起動する。必要なメモリの目安は、導入手順書にある
  6. ブラウザで `PUBLIC_URL` を開いて使う。HTTPS にするときは、前にプロキシを置く（導入手順書で説明する）
  7. 設問を変えるときは、定義を直し、検証コマンドで確かめてから再起動する
  8. 新しいリリースに上げるときは、イメージのバージョンと設定ファイル一式を差し替えて起動する。DB は、起動時に Flyway が移す
- 利用者から見たこと：画面と操作は今と同じ。フッターの GitHub のリンクは、このリポジトリを指す
- 配布物
  - アプリのイメージ：Spring Boot の JAR と、画面（Vue のビルド結果）を1つに入れる。バックエンドが、画面と API を同じポート（8080）で配信する
  - 配布用の compose：app・db・gotenberg の3つ。外に公開するポートは app だけ。Gotenberg は、compose の中の `http://app:8080` の結果ページを開いて PDF にする
  - compose のメモリの上限と、`PDF_MAX_CONCURRENCY`・`PDF_MAX_QUEUE_SIZE` の既定値は、Gotenberg のメモリの使い方を測ってから決める
  - リリースのたびに、イメージをレジストリに公開し、組になる設定ファイル一式を配る
  - ライセンスのファイルを置き、同梱するもの（Font Awesome など）のライセンスの表示もそろえる
  - `README.md` を、導入手順書に書き換える
    - スキーマの解説も書く（`additionalProperties` で書き間違いを検出していること、グループの合計10件・項目の総数500件の上限など）
    - 今の `README.md` には、移行前のアプリの構成（AWS Lambda での PDF 生成など）の図と説明が残っている
  - サンプル定義は、スキルシートと、もう1つのテーマの2種類
  - 開発用の `docker-compose.yml`（Vite の開発サーバを使う形）は、今のまま残す
- やらないこと：Go への置き換え、公開デプロイ

## 段階5で確かめること

依頼者が決めるもの（この順で確かめる）

1. 作業の分け方と順番
2. 英語版を今回の配布に含めるか（`DECISIONS.md`「画面の言語」には、英語版は配布の段階で別の版として配布するとある）
3. ライセンス
4. 配り方：イメージを置くレジストリ、設定ファイル一式の渡し方、バージョンの付け方
   - 案：リリースごとに、イメージのバージョンと設定ファイル一式を組にして配る
5. `config.json` から環境変数へ渡す仕組み
6. DB の接続の設定（ユーザー名・パスワード）を、管理者が `.env` で変えられるようにするか（今は `application.properties` に固定の既定値がある）
7. 検証コマンドの呼び方
8. 2つ目のサンプル定義のテーマ
   - `selectableGroups` が0件の構成にすると、看板の例も示せる
   - 候補：研修・イベントの満足度（参加したセッションをチェックする）、社内ツールの利用状況、店舗・サービスの評価
9. compose のメモリの上限と、`PDF_MAX_CONCURRENCY`・`PDF_MAX_QUEUE_SIZE` の既定値（今は仮に、Gotenberg のメモリの上限 1G、2 と 10）。Gotenberg のメモリの使い方を測ってから決める
10. 導入手順書に README 用の動画を載せるか
    - 載せる場合は、`capture/` の操作の手順（名前の欄・評価・PDF のボタンの文言と流れ）と、撮影先の URL（`playwright.capture.config.ts`。今は旧アプリの本番）を直す
11. `deploy.yml`（Railway への公開デプロイの名残）の扱い

Claude が決めるもの

- 画面のビルド結果を、JAR に入れるか、イメージのフォルダに置くか
- 設定ファイル一式を、リポジトリの中のどこに置くか（4の答えによっては、依頼者に確かめる）

## 変えない名前

改名はすべて済んだ。次の名前は変えない。

- `SurveyPage.vue`、`NotFound.vue`、`AnswerItem.vue`、`PdfButton.vue`・`CsvButton.vue`・`ShareUrlButton.vue`、`shareUtils.ts`
- `BaseButton.vue` の `inactive`、`useValidation` の `collectIncomplete`

## 実装のときに確かめること

- フロントの60秒の打ち切りは、`/status` が failed を返すようになっても、受け皿として残す
- PDF のサイズ（49項目で約 0.6MB）が、DB の容量に対して問題ないか
- Gotenberg が通信の終わりを待つか（`skipNetworkIdleEvent` の既定）

## 未決事項

- CI でスキーマを Ajv の strict モードで読み込むか（CI を検討するときに決める）
  - 使う場合は、`ajv.addKeyword` で `patternErrorMessage` と `errorMessage` を登録する
- 公開デプロイを考えるときに確かめること
  - 本番での `surveys/` の渡し方。今の本番のイメージには `surveys/` が入っていないので、そのままでは起動しない（`SURVEY_DIR` が無いと起動を止める）。候補：イメージに入れる、実行するときにマウントする、両方
  - `deploy.yml` の自動実行を戻すときに、`on:` と、`github.event.workflow_run` を使う `if:` の条件を作り直す。今の `on:` は `workflow_dispatch` だけなので、手動で実行しても `flags` のジョブが飛ばされ、何もデプロイされない
- レンタルサーバーで動く PHP 版を作るか
- `vue-frontend` の TypeScript 6 への移行
  - 上げる場合は `typescript@~6.0.3` と `@vue/tsconfig@^0.9.1` を揃えて上げる
  - typescript-eslint の対応範囲が `<6.1.0` のため、`^` ではなく `~` にする
  - npm の `latest` は 7 系なので、バージョンは明示して入れる

## 依存関係

- `vue-frontend` には moderate の脆弱性が25件残っている。上流の更新を待つ
  - 25件は、#7 で vite を 7.3.8 に上げる前の件数。上げた後の件数は、まだ確かめていない
  - `minimatch`（<11.0.1）と `glob`（<14.0.2）。どちらも開発用の依存（ESLint 9 系、prettier のプラグイン、`@vue/test-utils`）
- `@vitest/eslint-plugin` はロックファイル上 1.6.27
  - 1.6.28 は TypeScript 6 以上が前提のため、引数なしの `npm update` は衝突で止まる
  - 更新は、対象のパッケージを指定して行う

## 環境の注意

- macOS では、`npm ci` のたびに fsevents の install script がブロックされた警告が出る。動作には影響しないため、`allowScripts` には追加していない
- `eclipse-temurin:25-jdk-alpine`・`25-jre-alpine` は、arm64 で動くことを確認済み
