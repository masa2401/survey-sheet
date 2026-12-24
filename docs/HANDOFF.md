# 引き継ぎ

最終更新：2026-12-24

## 現在地

- 今回の作業のゴールは、Spring Boot 版を OSS として配布するところまで。段階1〜4は終わり、#6 で `main` にマージ済み。今は段階5で、単位1（動く配布物）・単位2（検証コマンド）・単位3（メモリの測定と既定値）・単位4（リリースとライセンス）・単位5（導入手順書）が終わった。残りは最初のリリースだけ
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
- シートの API（土台・CSV・PDF の単位）を、Spring Boot 版で作り終えた
  - 入口は `SheetController`、保存・照合・期限の確認は `SheetService`、定義との照合と文言つきの回答の組み立ては `service/sheet/AnswerAssembler`（普通のクラス）
  - 同時に届いた同じ冪等キーは、`SheetRepository.insertIfAbsent`（`ON CONFLICT DO NOTHING`）で1行にまとめる
  - 共有・描画役が開く・ダウンロードの URL は `SheetUrls`（すべて `PUBLIC_URL` と `PDF_PAGE_URL` から作る）、本文の上限は `config/RequestBodyLimitFilter`、エラーの応答は `GlobalExceptionHandler`
  - CSV：ファイル名は `service/sheet/SheetFileName`（PDF と共用）、中身は `service/sheet/SheetCsv`（どちらも普通のクラス）。シートの確認と日付は `SheetService.csv`
  - PDF：依頼・状態・ダウンロードは `SheetPdfService`、Gotenberg への依頼は `service/pdf/GotenbergPdfRenderer`（`PdfRenderer` の実装）、待ち行列は `config/PdfConfig` の `pdfExecutor`、PDF の行は `SheetPdf`・`SheetPdfRepository`
  - V1 は `V1__create_sheets.sql` に作り直した（`sheet_pdfs` も含む）
  - 開発の compose に、Gotenberg（`gotenberg/gotenberg:9.12.0-chromium`。ポートは公開しない）と、`TZ`・`PDF_PAGE_URL`・`GOTENBERG_URL` を書いた（反映には、バックエンドのコンテナの作り直しが要る）
    - Gotenberg の起動と、`--chromium-allow-list` の効き方（一覧の外は 403）は確認済み
    - Gotenberg の `--chromium-max-queue-size` は既定（上限なし）のまま。同時に頼む数は、バックエンドが6以下に抑える
    - 開発の compose の Gotenberg のメモリの上限は、配布用と同じ 768M
    - Gotenberg 9.12 では、CSS のマスクで描いたアイコンは PDF に出る。`printBackground=false` でも背景色が印刷されるので、`ResultPage.vue` の枠に `print:bg-transparent` を付けて消している
  - 回数制限・信頼するプロキシ・`API_PUBLIC_URL`・CORS の設定は消した
- 段階5の単位1（動く配布物）を作った
  - `config.json`：読むのは `service/definition/AppConfigLoader`（普通のクラス。定義ファイルと同じ読み込みと検証の処理を使う）、Spring とつなぐのは `AppConfigService`。スキーマは `schema/config.schema.json`。名前の上限と期限の日数は `AppConfigService` から取る
    - 間違いの一覧の見出しは「設定ファイルに N 件の間違いがあります。」（定義ファイルは「定義ファイルに…」）。`DefinitionError.report` に見出しの種類を渡す
    - パスは環境変数 `CONFIG_FILE`。未設定なら起動を止める
  - 置き場所：配布用の compose と `.env` の見本は `distribution/`（`compose.yaml`・`.env.example`）、`config.json` はリポジトリ直下（開発の compose とテストも同じファイルを使う）
    - リリースのときに、`distribution/` の2つと `config.json`・`schema/`・`surveys/`・`LICENSE` を一式にまとめる（単位4）
  - イメージ（`spring-backend/Dockerfile`。context はリポジトリ直下）
    - 画面をビルドして JAR の `static/` に入れ、バックエンドが配る。画面のファイルは `no-cache`、応答の圧縮を有効にした
    - コンテナの中では、アンケートのフォルダを `/app/survey`、`config.json` を `/app/config.json` に置く（イメージの `ENV` の `SURVEY_DIR`・`CONFIG_FILE`）
    - root でないユーザー（`app`）で動かす。画面のビルドは、CI と同じ npm 12 で行う
    - 読むファイルは `Dockerfile.dockerignore` で絞る
  - 配布用の compose
    - プロジェクト名は `survey-sheet` に固定
    - サービスは `survey-sheet`・`db`・`gotenberg`。DB の名前とユーザー名は `survey_sheet`、ボリュームは `db-data`、イメージは `survey-sheet:local`（一式を作るときに、GHCR の名前とリリースのバージョンに置き換える）
    - マウントは `create_host_path: false`（無いパスを指定したら、空のフォルダを作らずに止める）。再起動は `unless-stopped`
    - ヘルスチェック：アプリは画面を取れるか、DB は `pg_isready`
    - メモリの上限は `mem_limit` で書く（値は単位3）
  - DB の接続先・ユーザー名・パスワードは、`application.properties` に既定値を持たず、環境変数（`SPRING_DATASOURCE_*`）で渡す
  - 開発の compose：プロジェクト名は `survey-sheet-dev`。`config.json` を `/config.json` に渡す
    - `.env` は使わない。リポジトリを複製しただけの状態で起動し、PDF まで作れることを確認済み（Spring Boot 4.2.1）。古い名前のときのボリューム（`survey-sheet_pgdata` など）は残る
  - CI は、`config.json` の変更でもバックエンドのテストを動かす
  - 手元で一式を組んで、次を確かめた
    - 画面（TOP と共有の URL）、保存・共有・CSV・PDF（結果のページの形で、アイコンも出る）、名前の上限が `config.json` の値で効くこと
    - `config.json` の間違いは一覧の形で起動を止める。`.env` の `DB_PASSWORD` が無ければ compose が止まる。無いフォルダや無い `config.json` は、Docker が「bind source path does not exist」で止める
    - `APP_PORT=127.0.0.1:…` の形で書ける。止めて起動し直してもシートが残る
    - `config.json` をファイルごと置き換えて保存しても、`docker compose restart survey-sheet` で読み直す
- 段階5の単位2（検証コマンド）を作った
  - 呼び方は `docker compose run --rm validate`。入口は `ValidateCommand`。`main` が引数 `validate` で振り分け、Spring を起動しない
  - フォルダとファイルの確認と読み込みは、`DefinitionLoader.loadFrom`・`AppConfigLoader.loadFrom` にある。起動時（`DefinitionService`・`AppConfigService`）と検証コマンドが同じ処理を呼ぶ
  - 間違いの一覧は標準エラー、間違いが無いときの文は標準出力に出す。終了コードは、間違いがあれば 1、無ければ 0
  - 間違いが無いときの文（「定義ファイル（アプリの名前）と設定ファイルに、間違いはありません。」）は仮
  - 配布用の compose の `validate` のサービス：プロファイル `tools` を付け、`up` では起動しない。イメージとマウントは YAML のアンカーでアプリのサービスと共有し、DB・Gotenberg への依存は持たない
  - 手元の一式で、間違いが無いとき、両方に間違いがあるとき、アプリが動いている間に使ったとき（アプリは止まらない）を確かめた
- 段階5の単位3（メモリの測定と既定値）を終えた
  - 既定値：`PDF_MAX_CONCURRENCY` は 2、`PDF_MAX_QUEUE_SIZE` は 10。配布用の compose の上限は Gotenberg 768M・アプリ 512M・DB 256M で、Gotenberg だけ `.env` の `GOTENBERG_MEMORY` で変えられる
  - 測った条件：MacBook の Docker（arm64、CPU 10個）。定義の上限の500項目に回答したシート（PDF は50ページ）。x86 のサーバーでは測っていない
  - Gotenberg の最大（上限なし）：同時数1で 390MB、2で 558MB、4で 866MB、6で 1,148MB
  - 上限を付けて、全件できた組み合わせ：同時数1で 512M、2と3で 768M、4で 1G、6で 1.5G。同時数2で 512M、6で 1G は、一部の PDF が失敗した
  - 同時数2で12件を一度に頼んだときの時間：CPU の制限なしで約6秒、アプリと Gotenberg に0.5個ずつで40秒（画面の打ち切りは60秒）
  - アプリと DB は、50並列で約5,000回分の保存・表示・CSV を送り、エラー0件（アプリの最大 377MB、DB の最大 230MB）
  - 配布用の compose をそのまま使い、既定のままで12件すべてできること、20件を頼むとあふれた8件がすぐ失敗になること、`GOTENBERG_MEMORY` で上限が変わることを確かめた
- 段階5の単位4（リリースとライセンス）を作った。最初のリリースはまだ行っていない
  - リリース用のワークフローは `.github/workflows/release.yml`。タグの形、`main` に入っているか、同じ番号のリリースが無いかを確かめてから進む
    - 手動で実行すると、公開はせず、イメージのビルドと一式の動作の確認だけを行う
    - GitHub の上では、まだ動かしていない
  - `.github/scripts/bundle.sh`：一式（zip と tar.gz）を作る。イメージの名前は、ワークフローがリポジトリの名前から組み立てて渡す
  - `.github/scripts/smoke-test.sh`：一式を展開して起動し、検証コマンド・画面・PDF の生成を確かめる。専用のプロジェクト名（`survey-sheet-smoke`）で動かし、最後にボリュームごと消す。手元では `APP_PORT` を変えて動かす
  - `.github/release-notes.md`：リリースの説明のひな形（使うファイルと、上げるときに差し替えるもの）
  - イメージは Intel/AMD と ARM の両方に対応する。手元で両方を作り、ARM だけ起動を確かめた
  - ライセンスの表示は、イメージの `/app/licenses/` に入れる
    - フロントは Vite の `build.license`、バックエンドは `license-maven-plugin`（`pom.xml`）で、ビルドのときに一覧を作る。shadcn-vue から写したコードの分は `src/components/ui/LICENSE`
    - バックエンドの一覧は、名前・ライセンス・入手先だけ。JAR のうち13個は、自分のライセンスのファイルを持っていない
- 段階5の単位5（導入手順書）を作った
  - `README.md` の構成：必要なもの → サンプルで起動する → 自分のアンケートを作る → 設定を変える → 公開する → 運用する → 困ったとき → ライセンス
  - 書いた手順と JSON の例は、手元の一式で実際に動かして確かめた（起動、アンケートの切り替え、反映、バックアップと復元、DB のパスワードの変更、リリースの上げ方、看板の表示）
  - HTTPS（Caddy を前に置く形）は、手元の証明書で確かめた。実際のドメインでは試していない
  - ダウンロードのリンクは、最初のリリースを公開するまで開けない
  - `.env` を変えたときは `docker compose up -d`、定義ファイルと `config.json` を変えたときは `docker compose restart survey-sheet` で反映する
- Spring Boot は 4.2.1。4.1.2 で作った DB とシートをそのまま使えること、メモリが上限に収まることを確認済み
- バックエンドのテストは、`./mvnw test` で通ることを確認済み（174件）
- バックエンドのパッケージは `com.surveysheet`
- フロントの改修は、4つの単位がすべて済んだ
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
  - 管理者が書く設定（`config.json` の仕組みとキー、`.env` に書くもの、使うアンケートのフォルダの指定、DB のパスワードとポート、DB のデータの置き場所）
  - 定義ファイルの検証とエラーの一覧の形
  - リリースとライセンス（イメージの置き場所、一式の渡し方と上げ方、リリースのバージョン、始める操作、MIT）
  - 配信は同一デプロイだけ。公開デプロイは、とりあえず考えない
- `main` はブランチ保護済み（PR 必須、必須チェックは `ci-result`）
- Dependabot は alerts と security updates を有効にしている。version updates は GitHub Actions だけ（`dependabot.yml`）

## 進め方

- 段階5は、動く配布物を先に作り、管理者の手順の順に進める。単位1〜5は済んだ。残りは最初のリリース
  1. 動く配布物：画面込みのイメージ、配布用の compose、`.env.example`、`config.json` の仕組み、DB の接続の設定（済み）
  2. 検証コマンド（済み）
  3. メモリの測定と既定値（済み）
  4. リリースとライセンス：配り方・バージョン・GitHub Actions でのリリース、ライセンス（済み）
  5. 導入手順書：`README.md`、フッターのリンク（済み）
- 最初のリリースの手順（依頼者が行う）
  1. 変更を `main` に入れ、Actions の画面で「Release」を手動で実行して、通ることを確かめる
  2. `main` のコミットに `v1.0.0` のタグを付けてプッシュする
  3. GHCR のパッケージを、GitHub の画面で公開に切り替える（最初は非公開になる。公開にすると、非公開には戻せない）
  4. 下書きのリリースを確かめて公開する

## 完成形のイメージ（段階5を終えた時点）

- 管理者から見た流れ
  1. GitHub Releases から、設定ファイル一式（`compose.yaml`・`.env.example`・`config.json`・`schema/`・`surveys/` のサンプル）をダウンロードする。アプリのイメージは、compose が GHCR から取ってくる
  2. 導入手順書（`README.md`）を読み、`surveys/` のサンプルを複製して `survey.json` と `display.json` を書く。エディタで、スキーマの候補とエラーの波線が出る
  3. `.env.example` を `.env` に複製して、使うアンケートのフォルダ（`SURVEY_DIR`）・`PUBLIC_URL`・DB のパスワードなどを書く。名前の文字数の上限とシートの期限の日数は、`config.json` で変える
  4. 検証コマンド（`docker compose run --rm validate`）で、定義ファイルと `config.json` を確かめる。起動時と同じ形のエラーの一覧が出る
  5. `docker compose up` で、アプリ・DB・Gotenberg が起動する。必要なメモリの目安は、導入手順書にある
  6. ブラウザで `PUBLIC_URL` を開いて使う。HTTPS にするときは、前にプロキシを置く（導入手順書で説明する）
  7. 設問を変えるときは、定義を直し、検証コマンド（`docker compose run --rm validate`）で定義ファイルと `config.json` を確かめてから再起動する
  8. 新しいリリースに上げるときは、新しい一式の `compose.yaml` と `schema/` だけを差し替えて起動する。`.env`・`config.json`・`surveys/` は残す。DB は、起動時に Flyway が移す
- 利用者から見たこと：画面と操作は今と同じ。フッターの GitHub のリンクは、このリポジトリを指す
- 配布物
  - アプリのイメージ：Spring Boot の JAR と、画面（Vue のビルド結果）を1つに入れる。バックエンドが、画面と API を同じポート（8080）で配信する
  - 配布用の compose：survey-sheet・db・gotenberg の3つ。外に公開するポートは survey-sheet だけ。Gotenberg は、compose の中の `http://survey-sheet:8080` の結果ページを開いて PDF にする
  - compose のメモリの上限は、Gotenberg 768M・アプリ 512M・DB 256M。PDF の既定値は、同時に作る数が 2、順番を待てる数が 10
  - リリースのたびに、イメージを GHCR に公開し、組になる設定ファイル一式を GitHub Releases に付ける
  - ライセンスは MIT。同梱するもの（Font Awesome など）のライセンスの表示は、イメージに入れる
  - 導入手順書は `README.md`
  - サンプル定義は、スキルシートだけ
  - 開発用の `docker-compose.yml`（Vite の開発サーバを使う形）は、今のまま残す
- やらないこと：Go への置き換え、公開デプロイ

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
- compose のサービスの名前に `app` を使わない。`.app` はブラウザが常に https で開くドメイン（HSTS のプリロード）の一覧に入っているので、Gotenberg の Chromium が `http://app:…` を https に変えて開き、PDF が作れない
- 手元でイメージをビルドするときは、リポジトリ直下で `docker build -f spring-backend/Dockerfile -t survey-sheet:local .` を実行する
- 配布用の compose を開発用と同時に試すときは、`.env` の `APP_PORT` を変える（開発用のバックエンドが 8080 を使う）
- リポジトリ直下に `compose.yaml` を置くと、`docker compose up` が開発用の `docker-compose.yml` より優先して読む
- 開発用と配布用の compose のプロジェクト名が同じだと、ネットワークを共有し、サービスの名前（`db` など）がぶつかる
