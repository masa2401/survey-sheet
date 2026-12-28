# 引き継ぎ

最終更新：2026-12-28

## 現在地

- `v1.0.0` を OSS として公開している。イメージは GHCR、設定ファイル一式は GitHub Releases に置く
- 進行中の作業は無い。次の候補は「今後の候補」を参照する

## 今後の候補

### 検討中の機能

- 設定用のローカルアプリ：定義ファイル（`survey.json`・`display.json`）と `.env` を、画面で編集できるようにする
- 集計機能

### 未決事項

- レンタルサーバーで動く PHP 版を作るか
- CI でスキーマを Ajv の strict モードで読み込むか
  - 使う場合は、`ajv.addKeyword` で `patternErrorMessage` と `errorMessage` を登録する

### 別のプロジェクトで行うもの

- Go への置き換え

### まだ確かめていないこと

- Intel/AMD のサーバーでのメモリと時間（起動と PDF の生成は、「Release」のワークフローで確かめている）
- 実際のドメインでの HTTPS（手元の証明書では、Caddy を前に置く形で動く）
- 実際の Safari での URL のコピー（iPhone は、確かめる端末が無い）
- PDF をためたときの DB の容量（49項目のシートで、1件が約 0.6MB）

## コードの構成

### バックエンド（`com.surveysheet`）

- 定義の API（`GET /api/survey`）
  - 読み込み・検証・番号・バージョン・表示設定の既定値は、`service/definition/` の普通のクラスで処理する。Spring とつなぐのは `DefinitionService`、起動を止めるときの表示は `StartupFailureAnalyzer`
  - `schema/` は、`pom.xml` のリソースでクラスパスに取り込む
- アイコン
  - `IconService`（アイコンの名前から URL を作り、SVG を読む）、`IconController`（`GET /api/icons/{style}/{fileName}`）
  - Font Awesome の SVG とライセンスは、`pom.xml` の `maven-dependency-plugin` で、ビルドのときに取り込む
  - `font-awesome.version` を上げるときは、名前の一覧（`schema/icons.schema.json`）も直す（`IconSchemaTest` が一致を確かめる）
- シートの API
  - 入口は `SheetController`、保存・照合・期限の確認は `SheetService`、定義との照合と文言つきの回答の組み立ては `service/sheet/AnswerAssembler`
  - 同時に届いた同じ冪等キーは、`SheetRepository.insertIfAbsent`（`ON CONFLICT DO NOTHING`）で1行にまとめる
  - 共有・描画役が開く・ダウンロードの URL は `SheetUrls`、本文の上限は `config/RequestBodyLimitFilter`、エラーの応答は `GlobalExceptionHandler`
  - CSV：ファイル名は `service/sheet/SheetFileName`（PDF と共用）、中身は `service/sheet/SheetCsv`
  - PDF：依頼・状態・ダウンロードは `SheetPdfService`、Gotenberg への依頼は `service/pdf/GotenbergPdfRenderer`、キューは `config/PdfConfig` の `pdfExecutor`、PDF の行は `SheetPdf`・`SheetPdfRepository`
- 設定
  - 名前の上限と期限の日数は `config/SheetConfig` が読む。範囲の確認は `config/SettingParser`（PDF の設定と共用）
  - DB の接続先・ユーザー名・パスワードは、`application.properties` に既定値を持たず、環境変数（`SPRING_DATASOURCE_*`）で渡す
- 検証コマンド
  - 入口は `ValidateCommand`。`main` が引数 `validate` で振り分け、Spring を起動しない
  - 読み込みと検証は、起動時と同じ `DefinitionLoader.loadFrom` を呼ぶ
  - 間違いの一覧は標準エラー、間違いが無いときの文は標準出力に出す。終了コードは、間違いがあれば 1、無ければ 0

### フロント（`vue-frontend/src/`）

- 起動：`main.ts` は、定義の読み込み → タブの名前 → pinia → バージョンの確認（`utils/versionCheck.ts` の `checkVersion`）→ ルーター → マウントの順に進む。失敗の画面は `components/LoadErrorPanel.vue`
- 定義：型は `types/definition.ts`、API を呼ぶのは `utils/api.ts` の `fetchDefinition`、置き場所は `utils/definition.ts`
- 固定の文言：`data/texts.ts`（`createTexts(scale)`）と `composables/useTexts.ts`
- アイコン
  - 管理者が指定するアイコンは `components/SurveyIcon.vue`（URL を CSS のマスクで、文字色の単色として出す）
  - 固定のアイコンは Font Awesome。使うものは `main.ts` の `library.add` に登録し、大きさは `text-*` で決める（`size-*` は効かない）
  - `components.json` の `iconLibrary` は `lucide` のまま。shadcn-vue の部品を足したときは、中のアイコンを Font Awesome に替え、`cn` は `@/lib/utils` のものを使う
- 回答の状態：`stores/useAnswerStore.ts`。項目のキーは `itemKey()`（`グループの id:設問の番号:項目の番号`）
- ガード（`router/index.ts`）
  - `versionResetGuard`：バージョンを戻したら TOP へ（共有ビューは除く）
  - `visibleGroupsGuard`：回答ページに表示するグループが無ければ TOP へ
  - `requiresAnswersGuard`：評価まで済んだ項目が無ければ、結果ページから TOP へ
- 結果ページ（`ResultPage.vue`）
  - 自分の結果は `previewSheet`、共有ビューは `fetchSheet` の応答を表示する。API に送る形は `utils/sheetRequest.ts` の `toRequestGroups` で作る
  - アイコンの画像を読み終えてから（`utils/images.ts`）、`data-pdf-ready` を付ける
- 保存（`composables/useSheetSave.ts`）
  - 冪等キーつきで送り、422 の送り直しと 409 の読み込み直しも受け持つ。CSV・URL 共有・PDF のボタンは、この処理を通す
  - `ShareMenu.vue` が保存の前後に `save`・`saved` を送り、`ResultPage.vue` が `EditableNameHeading.vue` の `commitDraft`（入力中の名前の確定）と `lock`（固定）を呼ぶ
  - 409 は、`restartWithNewVersion` でページを読み込み直し、起動時のバージョンの確認で TOP へ戻す
- PDF の状態：`composables/usePdfStatus.ts`。60秒の打ち切りは、バックエンドが failed を返さないときの受け皿として残す
- ダウンロードは `utils/download.ts`、URL のダイアログは `ShareUrlDialog.vue`、コピーは `utils/shareUtils.ts` の `copyFromInput`、「トップへ戻る」とやり直しの確認は `ReturnMenu.vue`

### テスト

- バックエンドは `./mvnw test`（Testcontainers）。サンプルの定義も、ここで検証を通す
- フロントの単体テストの定義は `src/testing/definition.ts`（`testDefinition`）、文言つきの回答は `src/testing/sheet.ts`（`testSheetGroups`）
- e2e（`vue-frontend/e2e/`）は、API をモックで代替する。モックは `mocks.ts`、テスト用の回答は `testData.ts`（`buildAnswer`）
  - 定義・アイコン・プレビューの API のモックは、`fixture.ts` が全テストに当てる。保存・PDF・共有リンクのモックは、使うテストで当てる
  - モックしていない `/api` は、通信エラーになる
  - ファイルの保存は、`download` イベントではなく、ファイルの URL への要求で確かめる（WebKit は、モックした応答をダウンロードとして扱わない）
- CI の e2e は、PR では Chromium だけ、`main` では Chromium・Firefox・WebKit を動かす

### 変えない名前

- `SurveyPage.vue`、`NotFound.vue`、`AnswerItem.vue`、`PdfButton.vue`・`CsvButton.vue`・`ShareUrlButton.vue`、`shareUtils.ts`
- `BaseButton.vue` の `inactive`、`useValidation` の `collectIncomplete`

## 配布物

- イメージ（`spring-backend/Dockerfile`。context はリポジトリ直下）
  - 画面をビルドして JAR の `static/` に入れ、バックエンドが配る。Intel/AMD と ARM の両方に対応する
  - アンケートのフォルダは、コンテナの `/app/survey`（イメージの `ENV` の `SURVEY_DIR`）に置く
  - root でないユーザー（`app`）で動かす。画面のビルドは、CI と同じ npm 12 で行う
  - 読むファイルは `Dockerfile.dockerignore` で絞る
- ライセンスの表示（イメージの `/app/licenses/`）
  - 一覧は、ビルドのときに作る。フロントは Vite の `build.license`、バックエンドは `license-maven-plugin`（`pom.xml`）
  - shadcn-vue から写したコードの分は `src/components/ui/LICENSE`
  - バックエンドの一覧は、名前・ライセンス・入手先だけ。自分のライセンスのファイルを持たない JAR がある
- 配布用の compose と `.env` の見本は `distribution/`
  - プロジェクト名は `survey-sheet`。サービスは `survey-sheet`・`db`・`gotenberg`・`validate`
  - `compose.yaml` のイメージは `survey-sheet:local`。一式を作るときに、GHCR の名前とリリースのバージョンに置き換える
  - マウントは `create_host_path: false`（無いパスを指定したら、空のフォルダを作らずに止める）
  - `validate` は、プロファイル `tools` を付け、`up` では起動しない。イメージとマウントは、YAML のアンカーでアプリと共有し、DB・Gotenberg への依存は持たない

### メモリの測定値

- 条件：MacBook の Docker（arm64、CPU 10個）で、定義の上限の500項目に回答したシート（PDF は50ページ）
- Gotenberg の最大（上限なし）：同時数1で 390MB、2で 558MB、4で 866MB、6で 1,148MB
- 上限を付けて、全件できた組み合わせ：同時数1で 512M、2と3で 768M、4で 1G、6で 1.5G
- 同時数2で12件を一度に頼んだときの時間：CPU の制限なしで約6秒、アプリと Gotenberg に0.5個ずつで40秒
- 50並列の保存・表示・CSV での最大：アプリ 377MB、DB 230MB

## リリースの手順

依頼者が行う。

1. 変更を `main` に入れ、Actions の画面で「Release」を手動で実行して、通ることを確かめる（公開はされない）
2. 確かめたコミットに `v1.2.3` の形のタグを付けてプッシュする（`git tag v1.2.3 <コミット>`、`git push origin v1.2.3`）
3. 「Release」が終わったら、下書きのリリースの説明を直して公開する

- 公開する前に間違いに気づいたら、下書きのリリースとタグを消して、やり直す
- ワークフロー（`.github/workflows/release.yml`）は、タグの形、`main` に入っているか、同じ番号のリリースが無いかを確かめてから進む
- 使うファイル
  - `.github/scripts/bundle.sh`：一式（zip と tar.gz）を作る
  - `.github/scripts/smoke-test.sh`：一式を展開して起動し、検証コマンド・画面・PDF の生成を確かめる。専用のプロジェクト名（`survey-sheet-smoke`）で動かし、最後にボリュームごと消す。手元では `APP_PORT` を変えて動かす
  - `.github/release-notes.md`：リリースの説明のひな形

## リポジトリの設定

- `main` はブランチ保護がある（PR 必須、必須チェックは `ci-result`）
- Dependabot は alerts と security updates を有効にしている。version updates は GitHub Actions だけ（`dependabot.yml`）

## 依存関係

- `vue-frontend` の `package.json` の `overrides` で、`js-beautify`（`@vue/test-utils` が使う）の `editorconfig` を4系、`glob` を14系に指定している
  - `js-beautify` 自身がこれらの版を使うようになったら、この指定を外す
- `vue-frontend` の TypeScript を `~6.0.3` にしているのは、`typescript-eslint` の対応範囲が `<6.1.0` のため

## 環境の注意

- 開発用の compose（`docker-compose.yml`）
  - プロジェクト名は `survey-sheet-dev`。`.env` は使わない
  - フロントは、Vite のプロキシで `/api` をバックエンドに中継する（`API_PROXY_TARGET`）
- 配布用の compose を開発用と同時に試すときは、`.env` の `APP_PORT` を変える（開発用のバックエンドが 8080 を使う）
- 開発用と配布用の compose のプロジェクト名が同じだと、ネットワークを共有し、サービスの名前（`db` など）がぶつかる
- リポジトリ直下に `compose.yaml` を置くと、`docker compose up` が開発用の `docker-compose.yml` より優先して読む
- 手元でイメージをビルドするときは、リポジトリ直下で `docker build -f spring-backend/Dockerfile -t survey-sheet:local .` を実行する
- compose のサービスの名前に `app` を使わない。`.app` はブラウザが常に https で開くドメイン（HSTS のプリロード）の一覧に入っているので、Gotenberg の Chromium が `http://app:…` を https に変えて開き、PDF が作れない
- Gotenberg
  - `--chromium-allow-list` の外の URL は 403 になる
  - `--chromium-max-queue-size` は既定（上限なし）のまま。同時リクエスト数は、バックエンドが6以下に抑える
  - `printBackground=false` でも背景色が印刷されるので、`ResultPage.vue` の枠に `print:bg-transparent` を付けて消している
- macOS では、`npm ci` のたびに fsevents の install script がブロックされた警告が出る。動作には影響しないため、`allowScripts` には追加していない
