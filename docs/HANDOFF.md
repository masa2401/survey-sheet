# 引き継ぎ

最終更新：2026-12-11

## 現在地

- 段階2（設問の定義の形と、JSON Schema の作成）は完了し、`main` にマージ済み（#3）
  - スキーマは `schema/`、スキルシートのサンプルは `surveys/skill-sheet/` にある
  - VS Code でのスキーマのキーワードの効き方も確認済み
- 段階3と4の、API の形とデータの持ち方に関わる検討は、ひととおり終わった
- 役割分担の方針（フロントは表示と状態の管理だけ。`ROADMAP.md` の「役割分担」）が決まった
- 定義の API（`GET /api/survey`）を、Spring Boot 版で作った（作業ブランチ）
  - 起動時の読み込み・検証・番号・版・表示設定の既定値と、間違いがあれば起動を止める処理
  - 処理は `service/definition/` の普通のクラス、Spring とつなぐのは `DefinitionService`、エラーの表示は `StartupFailureAnalyzer`
  - `schema/` は `pom.xml` のリソースでクラスパスに取り込み、開発の compose は `schema/`・`surveys/` をマウントする
  - 本番の `Dockerfile` のビルドの `context` は、リポジトリ直下（`deploy.yml` も同じ）
- シートの API（土台・CSV・PDF の単位）を、Spring Boot 版で作り終えた（作業ブランチ）
  - 入口は `SheetController`、保存・照合・期限の確認は `SheetService`、定義との照合と文言つきの回答の組み立ては `service/sheet/AnswerAssembler`（普通のクラス）
  - 同時に届いた同じ冪等キーは、`SheetRepository.insertIfAbsent`（`ON CONFLICT DO NOTHING`）で1行にまとめる
  - 回数制限は `SaveRateLimiter`、IP の取り方は `TrustedProxies`（設定は `TrustedProxiesConfig`）、共有・描画役が開く・ダウンロードの URL は `SheetUrls`、本文の上限は `config/RequestBodyLimitFilter`、エラーの応答は `GlobalExceptionHandler`
  - CSV：ファイル名は `service/sheet/SheetFileName`（PDF と共用）、中身は `service/sheet/SheetCsv`（どちらも普通のクラス）。シートの確認と日付は `SheetService.csv`
  - PDF：依頼・状態・ダウンロードは `SheetPdfService`、Gotenberg への依頼は `service/pdf/GotenbergPdfRenderer`（`PdfRenderer` の実装）、待ち行列は `config/PdfConfig` の `pdfExecutor`、PDF の行は `SheetPdf`・`SheetPdfRepository`
  - V1 は `V1__create_sheets.sql` に作り直した（`sheet_pdfs` も含む）。V1 を変えたので、開発環境は DB のボリューム（`survey-sheet_pgdata`）を消してから使う
  - 開発の compose に、Gotenberg（`gotenberg/gotenberg:9.12.0-chromium`。ポートは公開しない）と、`API_PUBLIC_URL`・`TZ`・`PDF_PAGE_URL`・`GOTENBERG_URL` を書いた（反映には、バックエンドのコンテナの作り直しが要る）
    - Gotenberg の起動と、`--chromium-allow-list` の効き方（一覧の外は 403）は確認済み
    - Gotenberg の `--chromium-max-queue-size` は既定（上限なし）のまま。同時に頼む数は、バックエンドが6以下に抑える
    - Gotenberg のメモリの上限は、仮に 1G
  - 古い PDF のコード、`aws.*` の設定、AWS の依存、`FRONTEND_BASE_URL`、`aws-lambda/`、`deploy.yml`・`test.yml` の Lambda のジョブは消した
- バックエンドのテストは、`./mvnw test` で通ることを確認済み（182件）
- バックエンドのパッケージは `com.surveysheet` に改名した
- フロントの改修を、4つの単位に分けて進めている（「進め方」）。単位1（土台）が済んだ
  - ファイルの改名は済んだ。`MenuItemButton.vue` は `ShareMenuItem.vue` にした
  - 定義の読み込み：型は `types/definition.ts`、API を呼ぶのは `utils/api.ts` の `fetchDefinition`、置き場所は `utils/definition.ts`。`main.ts` は、読み込み → タブの名前 → ルーター → マウントの順（版の確認は単位2で入れる）
  - `index.html` の `<title>` と読み込み中の表示、失敗の画面（`components/LoadErrorPanel.vue`）、ヘッダーの `appName`、失敗したときにガードを通す処理を作った
  - 固定の文言は `data/texts.ts`（`createTexts`）と `composables/useTexts.ts`。移したのは、ヘッダー・テーマの切り替え・ページが無い画面・失敗の画面の分
  - 開発の環境は、Vite のプロキシで `/api` を中継する（`API_PROXY_TARGET`）。開発の compose のフロントに `API_PROXY_TARGET=http://backend:8080` を書いた（反映には、フロントのコンテナの作り直しが要る）
    - 中継と `allowedHosts`（`frontend` は通り、知らないホストは 403）は、小さな API を立てて確認済み
  - 単体テストの定義は `src/testing/definition.ts`（`testDefinition`）
  - フロントの単体テストは、`npm run test:unit:run` で通ることを確認済み（381件）
- フロントの TOP・回答・結果の画面は、まだ移行前の固定の設問データと、旧い API（`POST /api/sheets`、`/api/pdf/{id}/…`）を使っている
  - 開発の画面からは、まだ保存と PDF がつながらない（単位3で新しいシートの API に切り替える）
  - e2e は、単位4でモックに `GET /api/survey` を足すまで動かない（`main.ts` が定義の API を待つため）
- 決定済み（`DECISIONS.md`）
  - 定義の API の形（パス・`selectable` の印・`limits`・値が無い項目は `null`。アイコンの配信を除く）。表示設定は既定値を当てて返す
  - シートの API と DB の形（組み立て・URL 共有・PDF 生成・CSV・読み出しのパス、冪等キー、応答の形、エラーの `type`、回数制限、IP の取り方、期限、公開の URL、本文の上限、テーブルと列の名前）
  - 自分の結果ページの流れ（組み立ての API で表示し、URL 共有・PDF・CSV を押したときに保存する）
  - PDF の構成（描画役は Gotenberg だけ、描画役が開く URL、状態の持ち方、PDF がまだ無いときの 404、`sheet_pdfs`、同時に頼む数と待ち行列）。生成は PDF のボタンを押したときに始める
  - フロントの読み込みと状態（読み込みの場所、タブの名前、読み込み中の表示、失敗したときの表示、定義の API の応答の置き場所、型の名前、API の呼び方、回答の状態の形、版の確認）
  - 画面の固定の文言（`texts.ts` の形、関数で文を作る書き方、尺度の名前を差し込む6つの文）
  - ヘッダーのアイコンも、管理者が表示設定で指定できる（項目の名前と既定値は単位2で決める）
  - CSV はバックエンドで作る。星の表示と凡例はフロントで作る
  - CSV と PDF のファイル名（表示設定の `fileName` を共用、`Content-Disposition` の形、使えない文字の置き換え）、CSV の BOM、時間帯（`TZ`）
  - 名前の上限は管理者が設定する。管理者に渡す設定ファイルは `config.json`
  - 定義ファイルの検証とエラーの一覧の形
  - 共用するテスト用の定義の形
  - 公開デプロイは、とりあえず考えない
- コードの名前の見直しが終わった（「実装のときに変える名前」）
- `deploy.yml` は手動実行のみ。本番のデプロイ先は未設定
- `main` はブランチ保護済み（PR 必須、必須チェックは `ci-result`）
- Dependabot は alerts と security updates を有効にしている。version updates は GitHub Actions だけ（`dependabot.yml`）

## 進め方

- 改修のコードは、すべて終わってから `main` に取り込む。途中の区切りで CI を通す必要はない
- API の仕様を先に確定させる。手戻りが少なければ、作業の順番は問わない
- フロントの改修は、画面の流れで4つの単位に分ける
  1. 土台（済み）：定義の読み込み、タブの名前と読み込み中の表示、失敗の画面、ファイルの改名
  2. 回答：ストアの形、TOP、回答ページ、`QuestionSection`・`AnswerItem`、入力の検証、ルーターのガード、`data/questions/`・`surveyState.ts` の削除
  3. 結果と共有：組み立ての API での表示、保存と名前の固定、URL 共有・CSV・PDF の新しい API、共有ビュー、クエリ方式の削除、名前の先頭の文字の確認の削除、409 の戻し方
  4. e2e：モックとロケーター
- 単位ごとに、最初に「決めること」を確かめてから実装する
- ファイルの中の名前は、そのファイルを書き換える単位で変える
- 固定の文言は、各単位で、その単位で書き換える画面の分を `texts.ts` に移す。文面の変更も、そのファイルを書き換える単位で行う
- 単位2の後から単位3が終わるまで、結果ページとそのテストは動かなくてよい

## 完成形のイメージ（段階4を終えた時点）

- バックエンドは起動時に `SURVEY_DIR` の `survey.json` と `display.json` を読んで検証し、番号を振り、版を計算し、表示設定に既定値を当てて、メモリに持つ（済み）
- 定義の API は、メモリに持った内容と、名前の上限を返すだけ（済み）
- フロントは `main.ts` で定義の API を読み、`utils/definition.ts` に入れる（済み）。版を確かめてから、ルーターを使い始めてマウントする
- 回答の状態は、選んだグループと、チェックした項目と評価と、冪等キーだけを持つ
- 回答ページは、設問のデータを並べ、各項目のチェックと評価をストアから読む（結合した形を作らない）。設問の部品（`QuestionSection.vue`）は、ストアを直接書き換える。評価が未選択の項目のエラーは、ストアの状態から出す
- 自分の結果ページは、組み立ての API の応答を表示する。名前を確定しても保存しない
- URL 共有・PDF・CSV を押すと、冪等キーつきで保存してから、それぞれの操作を行う。保存した時点で名前を固定する
- 共有ビューと PDF は、保存したシートをそのまま表示する
- CSV と PDF は、バックエンドが保存したシートから作る（済み）

## 次の作業の候補

- フロントの単位2（回答）

## 単位2（回答）で行うこと

決めること。

- ヘッダーとグループのアイコン（単位2の最初に検討する）
  - 表示設定の項目の名前と既定値
  - アイコンの配信の仕組み（Lucide を誰がどこから配るか、URL の形、定義の API での渡し方）。ヘッダーとグループのアイコンで同じ仕組みにする
  - 読み込みに失敗したときの、ヘッダーのアイコン
  - 確かめること：CSS のマスク（`background-color: currentColor`）は、PDF の「背景は印刷しない」で消える見込み。アイコンに `print-color-adjust: exact` を付けて、Gotenberg で確かめる
- `data/questions/` を消すと、`useMergedSurvey.ts` と `ResultPage.vue` は型の確認でも通らなくなる。単位3までの間、型の確認も通らない状態を許すか、`data/questions/`・`useMergedSurvey.ts` を結果ページのために残すか
- 版が変わったときの一文を出す画面
- アンケートをやり直すリセットのボタン（`resetAll` と同じ処理を使う。置く画面も含めて）
- タブの間の状態の同期（入れるかどうかも含めて）

行うこと。

- 回答の状態を、選んだものだけを持つ形に変える
  - ストアの ID を `'answer'` にする
  - `version`・`resetAll`・冪等キーを持たせ、`main.ts` に版の確認を差し込む
  - `src/data/questions/`、`buildInitialSelections`・`buildQuestionsForCategory`・`normalizeSurveyState`（`utils/surveyState.ts`）を削除する
- 固定の文言を移す：`TopPage.vue`・`SurveyPage.vue`・`AnswerItem.vue`・`ValidationAlert.vue`・`ScaleGuide.vue`
  - `createTexts` に、尺度の名前（`scale`）の引数を足す
  - `constants.ts` の `LEVEL_LABELS` は無くす。星の表示と凡例は、評価の数値と `scale.levels` からフロントで作る
- TOP（`TopPage.vue`）
  - グループの `description` が `null` のときは、説明の `<p>` と `aria-describedby` を出さない
  - `selectableGroups` が0件なら選ぶ欄を出さない
  - 選ぶ欄の見出しと補足を、件数で切り替える（見出しの既定値はバックエンドが決める）
  - 全員が回答するグループが0件のときの開始ボタン（ツールチップと、押したときのフォーカス）
    - カードの枠は `has-[:focus-visible]` のため、プログラムからのフォーカスで出ない可能性がある。実機で確かめ、出なければカードを短く強調するなどで補う
  - `top.banner` の看板。本文は `text-sm`（14px）にする案
  - グループのカードの `has-[:checked]`・`has-[:focus-visible]`・`group-has-[:checked]` を、`has-checked`・`has-focus-visible`・`group-has-checked` に書き直す
- 回答ページ（`/survey`）：表示するグループが無いときは TOP へ移すガードを足す（`router/index.ts`）
- グループの並び順を、TOP と回答ページで、定義の API の順に揃える（結果ページは単位3）
- 全員が回答するグループが0件の定義を使うテストを足す
- `vi.mock` の差し替えが次のテストに残っていないかを、`useAnswerStore.test.ts`・`useNavigation.test.ts` で確かめる

## 単位3（結果と共有）で行うこと

決めること。

- PDF の描画役が待つ `data-pdf-ready` が、シートの読み込みの後に付くかを確かめる
- PDF・CSV のダウンロードのしかた
  - 今は `ShareMenu.vue` の `handlePdfDownload` で `window.open` している。ダウンロード用のエンドポイントが 410 を返すと、新しいタブにエラーの JSON が出る
- 版が違う（409）を受けたときの戻し方。フロントがメモリに持つ定義は古いままなので、初期値に戻すだけでは次の操作も 409 になる。定義の読み直し方と、一文の出し方をあわせて決める
- 組み立てに失敗したときの、自分の結果ページの表示
- 保存した時点で名前を固定する処理（確定後の編集の猶予の途中でも固定にする）
- URL 共有の API が失敗したときのボタンの表示（`ShareUrlButton.vue`。今は代わりにクエリ方式の URL をコピーしている）

行うこと。

- フロントを、新しいシートの API に合わせる
  - `api.ts` のパスと、リクエスト・応答の形。シートの側の型は `Sheet` を付けた名前にする
  - `useMergedSurvey.ts` は無くなる。`sheetMapper.ts`（`toSheetDto`・`toSurveyState`）は新しい形から組み立てる。`ResultPage.vue`（`handleNameCommitted` の保存と、共有ビューの経路）、それぞれのテスト
  - ストアと共有メニュー：`useAnswerStore.ts` の `savedDataSnapshot`・`isIdVerified`・`getSavedIdOrSave`、`ShareMenu.vue` の `openMenu`・`preparePdf`・`handlePdfRetry`、`usePdfStatus.ts` の `refreshDownloadUrl`・`requestRegeneration`（`request` と `retry` は PDF 生成の API を呼ぶ1つの操作にまとめる）
  - Lambda を指すコメントを、Gotenberg に合わせて直す：`usePdfStatus.ts`・`shareUtils.ts`
- フロントの CSV を、バックエンドの CSV の API に切り替える
  - `csvUtils.ts` とそのテストを削除し、`CsvButton.vue` を、CSV の API が返す URL を開く形に変える
- 名前の先頭の文字の確認をやめる
  - `useNameCommit.ts` の `errorMessage`・`INVALID_PREFIX_MESSAGE`、`EditableNameHeading.vue` の名前のエラーの表示、`constants.ts` の `FORMULA_PREFIX`
- クエリ方式の共有を削除する
  - 削除の対象：`shareUtils.ts` の圧縮・展開、`lz-string`、`ResultPage.vue` と `router/index.ts` の `data=`、関連するテスト
  - あわせて `isBackendEnabled()` を無くす（PDF ボタンの表示（`ShareMenu.vue`）や `api.ts` でも使っている）。`VITE_API_BASE_URL`（`.env.development`）も、旧い API を呼ぶ部分が無くなったら消す
- 固定の文言を移す：結果ページと共有まわり（`ResultPage.vue`・`ResultSkeleton.vue`・`EditableNameHeading.vue`・`ShareMenu.vue`・`ShareMenuItem.vue` を使う各ボタン・`usePdfStatus.ts`・`useNameGate.ts`・`useNameCommit.ts`）
  - 名前の入力欄の上限とラベルの数は、定義の API の `limits.userNameMaxLength` を使う（今は `EditableNameHeading.vue` の定数 `NAME_MAX_LENGTH`）
  - 文面の変更と、直すテスト
    - 「お名前」→「名前」：`EditableNameHeading.vue`、`useNameGate.ts`。テスト：`EditableNameHeading.test.ts`
    - 共有ビューのボタン（`ResultPage.vue`）。テスト：`App.test.ts`、`ResultPage.test.ts`
    - リンク切れの文（`ResultPage.vue`）：テストの修正は不要
  - 単位3の最後に、テンプレートに日本語が残っていないかを検索で確かめる（コメントと `console` のログは除く）
- 結果ページのグループの並び順を、定義の API の順に揃える
- `vi.mock` の差し替えが次のテストに残っていないかを、`ShareUrlButton.test.ts`・`ShareMenu.test.ts` で確かめる

## 単位4（e2e）で行うこと

- モック（`e2e/mocks.ts`）に `GET /api/survey` を足す（`testDefinition` を使う）。共有ビューのモックの応答の形を、新しいシートの API に合わせる
- ロケーター（`data-slot`）の改名（「実装のときに変える名前」）
- 単位3で消した機能のテスト：名前の先頭の文字の確認（`basicFlow.spec.ts`・`pages/ResultPage.ts`）、クエリ方式の共有（`share.spec.ts` と `pages/ResultPage.ts` の `data=` の扱い）
- 「お名前」→「名前」で直すテスト：`share.spec.ts`、`pages/ResultPage.ts`
- Lambda を指すコメントと名前を、Gotenberg に合わせて直す：`capture/00-warmup.spec.ts` のコメント、`e2e/share.spec.ts` の describe の名前
- `playwright.config.ts` の `VITE_API_BASE_URL` を消す

## 段階5以降で行うこと

- `API_PUBLIC_URL` を、別デプロイへの切り替えの印にも使うかを確かめる（段階5）
- `TheFooter.vue` の GitHub のリンク先（旧リポジトリ `FullStack-CreateSkillSheet`）を差し替える（段階7）
- `config.json` から環境変数へ渡す仕組み（段階7で決めてもよい）

## 実装のときに変える名前

名前の付け方は `CLAUDE.md` の「名前」に従う。処理ごと無くなるものは含めない。

バックエンドは変更済み。フロントのファイルの改名と、ファイル名と同じ書き出しの名前（`useAnswerStore` など）の変更も済んだ。

フロントのファイルで残っているもの。

- `utils/constants.ts` は無くす。`ROUTES` は `router/routes.ts` へ移し、`FORMULA_PREFIX` は削除する

フロントのファイルの中の名前。

- ストア
  - TOP で選んだグループの一覧：`selectedGroupIds`
  - チェックした項目と評価：`checkedItems`
  - `setCategoryChecked` → `setGroupSelected(groupId, selected)`
  - `setAnswerSelection` → `setItemChecked(key, checked)` と `setItemValue(key, value)` に分ける（引数の形は実装のとき）
  - 冪等キー：`idempotencyKey`（API の項目の名前と同じ）
- `useNameGate`：`isGuest` → `hasName`（真偽を反転。`ShareMenu.vue` は `v-if` と `v-else` の順を入れ替える）、`goToNameInput` → `focusInput`、`UseGuestGateReturn` は無くす（戻り値から型を導かせる）
- `useNavigation`：`goToTop`・`goToSurvey`・`goToResult` → `visitTop`・`visitSurvey`・`visitResult`
- `useValidation`
  - `flaggedAnswerIdsOf` → `getInvalidItemIds(groupId, questionId)`
  - 中だけの名前：`flaggedAnswers` → `snapshot`、`IncompleteAnswer` → `IncompleteItem`、`isSameAnswer` → `isSameItem`
- 型：`ValidationErrorItem` → `ValidationError`（`categoryLabel` → `groupLabel`）、`PdfGenerationState` → `PdfState`（値の `'waiting'` → `'idle'`。ほかの値は今のまま）、`StarLevel` は無くす（評価の値は `number`）
- `TopPage.vue`：`selectableCategories` → `selectableGroups`、`isCategoryChecked` → `isSelected`、`toggleCategory` → `toggle`
- `AnswerItem.vue`
  - props：`isChecked` → `checked`、`isFlagged` → `invalid`（評価が未選択かの判断も済ませて渡す）、`answerId` は無くす
  - イベント：`update:answer` → `update:checked`・`update:value`
  - `handleCheckChange`・`handleLevelChange` は無くし、テンプレートに `$event` で書く
- `QuestionSection.vue`：props の `flaggedAnswerIds` → `invalidItemIds`。イベントを中継せず、ストアの `setItemChecked`・`setItemValue` を呼ぶ（`SurveyPage.vue` の `handleAnswerUpdate` は無くなる）
- `v-for="category in …"` → `v-for="group in …"`

e2e のロケーター（`data-slot`）。

- `category-cards`・`category-card`・`category-card-title`・`category-card-description` → `group-cards`・`group-card`・`group-card-title`・`group-card-description`
- `skill-card`・`skill-info` → `item-card`・`item-info`
- `state-panel`・`state-panel-title` → `error-panel`・`error-panel-title`

変えないもの。

- `SurveyPage.vue`、`NotFound.vue`、`AnswerItem.vue`、`PdfButton.vue`・`CsvButton.vue`・`ShareUrlButton.vue`、`shareUtils.ts`、`WebConfig`
- `useNameGate` の `guard`、`BaseButton.vue` の `inactive`、`AnswerItem.vue` の `v-for` の `level`、`useValidation` の `collectIncomplete`

## 実装のときに確かめること

- フロントの60秒の打ち切りは、`/status` が failed を返すようになっても、受け皿として残す
- PDF のサイズ（DB の容量に対して）
- Gotenberg のメモリの使い方を測り、`PDF_MAX_CONCURRENCY`・`PDF_MAX_QUEUE_SIZE` の既定値（仮に 2 と 10）と、compose のメモリの上限（仮に 1G）を決める
- Gotenberg のライトモードの指定は、ページの読み込みの後に行われる。`index.html` のテーマのスクリプトと `useColorMode`（初期値 `auto`）で、ライトで描かれるかを確かめる

## 未着手の整理

- `README.md` を、利用者向けの導入手順書に書き換える（時期は未定）
  - スキーマの解説もここに書く（`additionalProperties` で書き間違いを検出していること、グループの合計10件・項目の総数500件の上限など）
  - 今の `README.md` には、移行前のアプリの構成（AWS Lambda での PDF 生成など）の図と説明が残っている

## 未決事項

- 段階6で Go のスキーマのライブラリを選ぶときに確かめること（Java の networknt 3.x では、次のとおり確認済み）
  - 正規表現の `\p{Cc}`・`\p{Zs}` が使えるか（Java：使える。Ajv・VS Code・Go の標準の正規表現も確認済み）
  - `maxLength` を Unicode の文字数（コードポイントの数）で数えるか（Java：コードポイントで数える）
  - キーの重複のエラーに、行番号などの位置の情報が付くか（Java：Jackson の例外から行・列・キーの並びが取れる。Go は v2 のエラーで確かめる）
  - JSON として読み込めなかったときのエラーの文に、ファイルの中身が含まれるか（Java：例外の文は使わず、行と列だけから文を作る。Jackson 3 は既定で中身を伏せる）
- 共用するテスト用の定義（`testdata/`）を作るときに決めること
  - 期待するエラーの書き方、正常系の期待する結果に含めるもの、境界のケースの範囲
  - 案：スキーマのファイルも共用する。規則を1つずつすべて試す（`alwaysShownGroups` 0件・`selectableGroups` 1件の形も入れる）
  - 両方の間違いがある定義では、期待するエラーはスキーマの分だけになる（コードの規則は、スキーマの違反が0件のときだけ確かめるため）
  - フロントのテスト用の定義（`src/testing/definition.ts`）と、バックエンドの応答を突き合わせるかも、このときに考える
- CI でスキーマを Ajv の strict モードで読み込むか（CI を検討するときに決める）
  - 使う場合は、`ajv.addKeyword("patternErrorMessage")` で登録する
- 2つ目のサンプル定義のテーマ（機能の改修が終わってから選ぶ）
  - `selectableGroups` が0件の構成にすると、看板の例も示せる
  - 候補：研修・イベントの満足度（参加したセッションをチェックする）、社内ツールの利用状況、店舗・サービスの評価
- 段階6で、Go 版の `Content-Disposition` の書き方を確かめる（`filename` と `filename*` の両方を書く形。この Mac に Go が無く未確認）
- Go 版で `schema/` をどう取り込むか（段階6）
  - `//go:embed` は `..` を含むパスを書けないので、モジュールを `go-backend/` などに置くと、直下の `schema/` を直接埋め込めない
- 配布物の組み方（段階7）
  - 案：リリースごとに、イメージの版と設定ファイル一式を組にして配る
- 公開デプロイを考えるときに確かめること
  - 本番での `surveys/` の渡し方。今の本番のイメージには `surveys/` が入っていないので、そのままでは起動しない（`SURVEY_DIR` が無いと起動を止める）。候補：イメージに入れる、実行するときにマウントする、両方
  - `deploy.yml` の自動実行を戻すときに、`on:` と、`github.event.workflow_run` を使う `if:` の条件を作り直す。今の `on:` は `workflow_dispatch` だけなので、手動で実行しても `flags` のジョブが飛ばされ、何もデプロイされない
- ライセンス（開発が進んでから決める）
- レンタルサーバーで動く PHP 版を作るか
- `vue-frontend` の TypeScript 6 への移行
  - 上げる場合は `typescript@~6.0.3` と `@vue/tsconfig@^0.9.1` を揃えて上げる
  - typescript-eslint の対応範囲が `<6.1.0` のため、`^` ではなく `~` にする
  - npm の `latest` は 7 系なので、バージョンは明示して入れる

## 依存関係

- `vue-frontend` には moderate の脆弱性が25件残っている。上流の更新を待つ
  - `minimatch`（<11.0.1）と `glob`（<14.0.2）。どちらも開発用の依存（ESLint 9 系、prettier のプラグイン、`@vue/test-utils`）
- `@vitest/eslint-plugin` はロックファイル上 1.6.27
  - 1.6.28 は TypeScript 6 以上が前提のため、引数なしの `npm update` は衝突で止まる
  - 更新は、対象のパッケージを指定して行う

## 環境の注意

- macOS では、`npm ci` のたびに fsevents の install script がブロックされた警告が出る。動作には影響しないため、`allowScripts` には追加していない
- `eclipse-temurin:25-jdk-alpine`・`25-jre-alpine` は、arm64 で動くことを確認済み
