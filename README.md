# survey-sheet

設問を JSON ファイルで定義し、差し替えて使用できるアンケートアプリです。\
Docker を使用して、自分のサーバーやパソコンで動作させます。

回答者は、該当する項目をチェックして、5段階で評価します。\
回答は1人ごとに1つのシートにまとめられ、URL・PDF・CSV で共有できます。

同梱のサンプルは、スキルシートを作成するアンケートです。\
設問を差し替えることで、イベントの満足度調査や研修の振り返りにも使用できます。

## 目次

- [動作環境](#動作環境)
- [1. サンプルを起動する](#1-サンプルを起動する)
- [2. アンケートを作成する](#2-アンケートを作成する)
- [3. 設定を変更する](#3-設定を変更する)
- [4. 公開する](#4-公開する)
- [5. 運用する](#5-運用する)
- [トラブルシューティング](#トラブルシューティング)
- [ライセンス](#ライセンス)

<br>

## 動作環境

- Docker と Docker Compose（動作確認には Docker Compose 5.6 を使用しています）
- メモリ 2GB 以上（目安）
- Intel/AMD または ARM の64ビット CPU

<br>

## 1. サンプルを起動する

### ダウンロードする

```bash
curl -LO https://github.com/masa2401/survey-sheet/releases/latest/download/survey-sheet.tar.gz
tar xzf survey-sheet.tar.gz
cd survey-sheet
```

zip 形式を使用する場合は、[survey-sheet.zip](https://github.com/masa2401/survey-sheet/releases/latest/download/survey-sheet.zip) を展開してください。内容は同じです。

展開すると、次のファイルが作成されます。

```
survey-sheet/
├── compose.yaml      起動の設定（変更しない）
├── .env.example      .env のテンプレート
├── schema/           エディタで入力候補やエラーを表示するためのファイル
├── surveys/
│   └── skill-sheet/  サンプルのアンケート
└── LICENSE
```

### DB のパスワードを設定する

`.env.example` を `.env` に複製します。

```bash
cp .env.example .env
```

`.env` を開き、`DB_PASSWORD=` の後ろに、任意のパスワードを入力します。\
パスワードには英数字を使用してください。

### 起動する

```bash
docker compose up -d
```

ブラウザで <http://localhost:8080> を開くと、サンプルのアンケートが表示されます。\
初回はイメージをダウンロードするため、時間がかかります。

| 操作               | コマンド                           |
| ------------------ | ---------------------------------- |
| 動作状況を確認する | `docker compose ps`                |
| ログを確認する     | `docker compose logs survey-sheet` |
| 停止する           | `docker compose stop`              |
| 再度起動する       | `docker compose up -d`             |

停止しても、保存したシートは削除されません。

<br>

## 2. アンケートを作成する

### サンプルを複製する

```bash
cp -R surveys/skill-sheet surveys/my-survey
```

`.env` の `SURVEY_DIR` を、複製したフォルダに変更します。

```bash
SURVEY_DIR=./surveys/my-survey
```

フォルダは `surveys/` の中に配置してください。\
ほかの場所に配置する場合は、2つのファイルの `$schema` のパスを修正します。

VS Code などのエディタで開くと、入力できる項目の候補と説明が表示され、\
誤りのある箇所には波線が表示されます。

### 設問を定義する（`survey.json`）

```json
{
  "$schema": "../../schema/survey.schema.json",
  "alwaysShownGroups": [
    {
      "id": "sessions",
      "label": "参加したセッション",
      "questions": [
        {
          "title": "午前の部",
          "prompt": "参加したものを選んで、満足度を付けてください。",
          "items": ["基調講演", "はじめてのコンテナ入門"]
        }
      ]
    }
  ],
  "selectableGroups": []
}
```

設問は「グループ → 設問 → 項目」の3階層で定義します。

| キー                | 内容                                                        | 上限               |
| ------------------- | ----------------------------------------------------------- | ------------------ |
| `alwaysShownGroups` | 全員が回答するグループ                                      | 下と合わせて10件   |
| `selectableGroups`  | 回答者が最初のページで選択した場合だけ表示するグループ      | 上と合わせて10件   |
| `id`                | グループの識別子。小文字の英数字とハイフンで指定する        | 32文字             |
| `label`             | グループの名前                                              | 30文字             |
| `description`       | グループの説明。`selectableGroups` だけに指定できる（任意） | 60文字             |
| `questions`         | 設問                                                        | グループごとに30件 |
| `title`             | 設問の見出し                                                | 40文字             |
| `prompt`            | 見出しの下に表示する、回答方法の案内                        | 100文字            |
| `items`             | 回答者がチェックして評価する項目                            | 設問ごとに20件     |

- 項目は、1件100文字まで、アンケート全体で500件までです
- 全員が回答するグループを0件にする場合は、選べるグループを2件以上定義します
- グループの名前、同じグループの設問の見出し、同じ設問の項目は、重複できません

### 表示を変更する（`display.json`）

```json
{
  "$schema": "../../schema/display.schema.json",
  "appName": "勉強会アンケート",
  "appIcon": "fa-solid fa-comments",
  "scale": {
    "name": "満足度",
    "levels": ["不満", "やや不満", "ふつう", "やや満足", "満足"]
  },
  "groupIcons": { "sessions": "fa-solid fa-microphone" },
  "top": {
    "banner": [
      "ご参加ありがとうございました。",
      "回答が終わったら、結果の URL を主催者にお送りください。"
    ]
  },
  "result": { "heading": "{name} さんの勉強会アンケート" }
}
```

すべて任意です。省略した項目には、既定値が使用されます。

| キー              | 内容                                                            |
| ----------------- | --------------------------------------------------------------- |
| `appName`         | アプリの名前。画面上部とブラウザのタブに表示する                |
| `appIcon`         | アプリの名前の左に表示するアイコン                              |
| `scale`           | 評価の名前（`name`）と、1〜5 の説明（`levels`）                 |
| `groupIcons`      | グループのアイコン。グループの `id` ごとに指定する              |
| `top.banner`      | 最初のページに表示する案内。1段落40文字まで、5段落まで          |
| `top.heading`     | 最初のページの、グループの選択欄の見出し                        |
| `result.heading`  | 結果の見出し。`{name}` で始め、その位置に回答者の名前が入る     |
| `fileName`        | PDF と CSV のファイル名。`{name}` に名前、`{date}` に日付が入る |
| `csv.itemHeading` | CSV の、項目の列の見出し                                        |

アイコンは、[Font Awesome](https://fontawesome.com/search?ic=free) の無料版から選び、\
`fa-solid fa-comments` のように、公式のクラス名で指定します。

### 検証して反映する

定義ファイルに間違いが無いかを検証します。

```bash
docker compose run --rm validate
```

間違いがある場合は、場所と修正方法が表示されます。

```
定義ファイルに 1 件の間違いがあります。

survey.json の alwaysShownGroups[0].label
  空欄や、先頭・末尾の空白、改行・タブなどの制御文字は使えません。
```

間違いが無くなったら、変更を反映します。\
実行するコマンドは、変更したファイルによって異なります。

| 変更したファイル              | 反映するコマンド                      |
| ----------------------------- | ------------------------------------- |
| `.env`（`SURVEY_DIR` など）   | `docker compose up -d`                |
| `survey.json`・`display.json` | `docker compose restart survey-sheet` |

`survey.json` の変更を反映すると、回答途中の入力内容は破棄され、\
最初から入力し直す必要があります。\
保存済みのシートは、回答時の設問のまま、期限まで表示できます。

<br>

## 3. 設定を変更する

| 項目                   | 内容                                                             | 省略時     |
| ---------------------- | ---------------------------------------------------------------- | ---------- |
| `SURVEY_DIR`           | 使用するアンケートのフォルダ                                     | 起動しない |
| `PUBLIC_URL`           | 回答者が開く URL。共有 URL とダウンロードの URL に使用する       | 起動しない |
| `DB_PASSWORD`          | DB のパスワード                                                  | 起動しない |
| `USER_NAME_MAX_LENGTH` | 回答者の名前の文字数の上限（1〜100）                             | `20`       |
| `SHEET_EXPIRY_DAYS`    | 保存したシートを削除するまでの日数（1〜365）                     | `5`        |
| `APP_PORT`             | 画面を公開するポート                                             | `8080`     |
| `TZ`                   | タイムゾーン。ファイル名の日付と、シートを削除する時刻に使用する | `UTC`      |
| `PDF_MAX_CONCURRENCY`  | 同時に生成する PDF の数（1〜6）                                  | `2`        |
| `PDF_MAX_QUEUE_SIZE`   | 生成を待機できる PDF の数（0〜100）                              | `10`       |
| `GOTENBERG_MEMORY`     | PDF を生成する Gotenberg が使用できるメモリの上限                | `768m`     |

`APP_PORT` を変更した場合は、`PUBLIC_URL` のポートも合わせて変更してください。

シートは、回答者が URL・PDF・CSV のいずれかを選択したときに保存されます。\
期限を過ぎたシートは開けなくなり、毎日午前3時にまとめて削除されます。

<br>

## 4. 公開する

ほかの人が利用できるようにする場合は、`PUBLIC_URL` を、回答者が開く URL に変更します。\
`localhost` のままでは、ほかの人が共有 URL を開けません。

回答者を限定する場合は、ネットワークやプロキシでアクセスを制限してください。

### HTTPS に対応する

HTTPS の通信は、アプリの前段に配置したプロキシで受け付けます。\
以下は、同じサーバーに [Caddy](https://caddyserver.com/) をインストールして使用する例です。

`.env` では、アプリのポートに、同じサーバーの中からだけ接続できるようにします。

```bash
PUBLIC_URL=https://survey.example.com
APP_PORT=127.0.0.1:8080
```

`Caddyfile` には、次のように記述します。

```
survey.example.com {
  reverse_proxy localhost:8080
}
```

<br>

## 5. 運用する

### バックアップする

DB の内容を、`backup.dump` に出力します。

```bash
docker compose exec db pg_dump -U survey_sheet -d survey_sheet -Fc -f /tmp/backup.dump
docker compose cp db:/tmp/backup.dump ./backup.dump
```

`.env` と `surveys/` も一緒に保管してください。

### バックアップから復元する

現在の DB の内容は、バックアップの内容に置き換わります。

```bash
docker compose stop survey-sheet
docker compose up -d --wait db
docker compose cp ./backup.dump db:/tmp/backup.dump
docker compose exec db pg_restore -U survey_sheet -d survey_sheet --clean --if-exists /tmp/backup.dump
docker compose up -d
```

### 新しいリリースにアップデートする

1. [リリースのページ](https://github.com/masa2401/survey-sheet/releases)で、修正が必要な設定が無いかを確認する
2. バックアップを作成する
3. 新しい設定ファイル一式を別のフォルダに展開し、`compose.yaml` と `schema/` だけを差し替える
4. `docker compose run --rm validate` で検証し、`docker compose up -d` で起動する

`.env` と `surveys/` は、そのまま使用します。

バージョンは `1.2.3` の形式です。1つ目の数字が変わったリリースでは、\
`.env`・`survey.json`・`display.json` を修正する必要があります。

### DB のパスワードを変更する

DB のパスワードは、初回の起動時に設定されます。\
後から変更する場合は、DB 側のパスワードを変更してから、`.env` を同じ値にします。

```bash
docker compose exec db psql -U survey_sheet -d survey_sheet -c "ALTER USER survey_sheet PASSWORD '新しいパスワード'"
docker compose up -d
```

2行目は、`.env` の `DB_PASSWORD` を変更した後に実行します。

### PDF の同時生成数を増やす

PDF は2件ずつ生成し、10件まで待機できます。\
上限を超えた分は失敗となり、回答者が画面から再試行できます。

同時に生成する数を増やす場合は、`.env` でメモリの上限も合わせて変更します。

| `PDF_MAX_CONCURRENCY` | `GOTENBERG_MEMORY` の目安 |
| --------------------- | ------------------------- |
| 1〜3                  | `768m`                    |
| 4                     | `1g`                      |
| 5〜6                  | `1536m`                   |

アプリのメモリの上限は 512MB、DB は 256MB です。

<br>

## トラブルシューティング

まず、`docker compose ps` とログを確認してください。

```bash
docker compose logs --tail 50 survey-sheet
```

| メッセージ・症状                                         | 原因と対処方法                                                                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `required variable DB_PASSWORD is missing a value`       | `.env` が無いか、`DB_PASSWORD` が空です。`.env` に設定してください                                                 |
| `bind source path does not exist`                        | `SURVEY_DIR` のフォルダがありません。パスを確認してください                                                        |
| `port is already allocated`                              | ポートがほかで使用されています。`APP_PORT` と `PUBLIC_URL` を変更してください                                      |
| `password authentication failed for user "survey_sheet"` | `.env` と DB のパスワードが違います。「[DB のパスワードを変更する](#db-のパスワードを変更する)」を参照してください |
| 画面が開かず、`survey-sheet` が再起動を繰り返す          | ログに表示されている間違いを修正してください。定義ファイルは、検証コマンドでも確認できます                         |
| 共有 URL が `localhost` になっている                     | `PUBLIC_URL` を、回答者が開く URL に変更してください                                                               |
| リクエストが集中すると、一部の PDF の生成が失敗する      | 「[PDF の同時生成数を増やす](#pdf-の同時生成数を増やす)」を参照してください                                        |

<br>

## ライセンス

[MIT ライセンス](LICENSE)で公開しています。

同梱しているライブラリとアイコンのライセンスは、イメージに含まれています。

```bash
docker compose exec survey-sheet ls licenses
docker compose exec survey-sheet cat licenses/frontend.md
```
