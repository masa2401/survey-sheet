# survey-sheet

設問を JSON ファイルで書き、差し替えて使うアンケートアプリです。\
Docker を使って、自分のサーバーやパソコンで動かします。

回答者は、当てはまる項目をチェックして、5段階で評価します。\
回答は1人分のシートにまとまり、URL・PDF・CSV で渡せます。

同梱のサンプルは、スキルシートを作るアンケートです。\
設問を差し替えれば、イベントの満足度や研修の振り返りにも使えます。

## 目次

- [必要なもの](#必要なもの)
- [1. サンプルで起動する](#1-サンプルで起動する)
- [2. 自分のアンケートを作る](#2-自分のアンケートを作る)
- [3. 設定を変える](#3-設定を変える)
- [4. 公開する](#4-公開する)
- [5. 運用する](#5-運用する)
- [困ったとき](#困ったとき)
- [ライセンス](#ライセンス)

## 必要なもの

- Docker と Docker Compose（動作の確認には Docker Compose 5.6 を使っています）
- メモリ 2GB 以上が目安
- Intel/AMD か ARM の、64ビットの CPU

## 1. サンプルで起動する

### ダウンロードする

```bash
curl -LO https://github.com/masa2401/survey-sheet/releases/latest/download/survey-sheet.tar.gz
tar xzf survey-sheet.tar.gz
cd survey-sheet
```

zip がよければ、[survey-sheet.zip](https://github.com/masa2401/survey-sheet/releases/latest/download/survey-sheet.zip) を展開してください。中身は同じです。

展開すると、次のファイルがあります。

```
survey-sheet/
├── compose.yaml      起動の設定（書き換えない）
├── .env.example      .env の見本
├── config.json       アプリの設定
├── schema/           エディタに候補や間違いを出すためのファイル
├── surveys/
│   └── skill-sheet/  サンプルのアンケート
└── LICENSE
```

### DB のパスワードを決める

`.env.example` を `.env` に複製します。

```bash
cp .env.example .env
```

`.env` を開き、`DB_PASSWORD=` の後ろに、好きなパスワードを書きます。\
英数字で書いてください。`$` があると、そこから後ろが消えます。

### 起動する

```bash
docker compose up -d
```

ブラウザで <http://localhost:8080> を開くと、サンプルのアンケートが出ます。\
初回はイメージをダウンロードするので、時間がかかります。

| すること           | コマンド                           |
| ------------------ | ---------------------------------- |
| 動いているかを見る | `docker compose ps`                |
| ログを見る         | `docker compose logs survey-sheet` |
| 止める             | `docker compose stop`              |
| もう一度起動する   | `docker compose up -d`             |

止めても、保存したシートは残ります。

## 2. 自分のアンケートを作る

### サンプルを複製する

```bash
cp -R surveys/skill-sheet surveys/my-survey
```

`.env` の `SURVEY_DIR` を、複製したフォルダに変えます。

```bash
SURVEY_DIR=./surveys/my-survey
```

フォルダは `surveys/` の中に置いてください。\
ほかの場所に置くときは、2つのファイルの `$schema` のパスを直します。

VS Code などのエディタで開くと、書ける項目の候補と説明が出て、\
書き間違いには波線が付きます。

### 設問を書く（`survey.json`）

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

設問は「グループ → 設問 → 項目」の3段で書きます。

| 書くもの            | 内容                                                    | 上限               |
| ------------------- | ------------------------------------------------------- | ------------------ |
| `alwaysShownGroups` | 全員が答えるグループ                                    | 下と合わせて10件   |
| `selectableGroups`  | 回答者が最初のページで選んだときだけ出すグループ        | 上と合わせて10件   |
| `id`                | グループの識別子。小文字の英数字とハイフンで書く        | 32文字             |
| `label`             | グループの名前                                          | 30文字             |
| `description`       | グループの説明。`selectableGroups` だけに書ける（任意） | 60文字             |
| `questions`         | 設問                                                    | グループごとに30件 |
| `title`             | 設問の見出し                                            | 40文字             |
| `prompt`            | 見出しの下に出す、回答のしかたの案内                    | 100文字            |
| `items`             | 回答者がチェックして評価する項目                        | 設問ごとに20件     |

- 項目は、1件100文字まで、アンケート全体で500件までです
- 全員が答えるグループを0件にするときは、選べるグループを2件以上書きます
- グループの名前、同じグループの設問の見出し、同じ設問の項目は、重複できません

### 見た目と言葉を変える（`display.json`）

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

すべて任意です。書かなかった項目は、既定の文言になります。

| 書くもの          | 内容                                                            |
| ----------------- | --------------------------------------------------------------- |
| `appName`         | アプリの名前。画面の上とブラウザのタブに出る                    |
| `appIcon`         | アプリの名前の左に出すアイコン                                  |
| `scale`           | 評価の名前（`name`）と、1〜5 の説明（`levels`）                 |
| `groupIcons`      | グループのアイコン。グループの `id` ごとに書く                  |
| `top.banner`      | 最初のページに出す案内。1段落40文字まで、5段落まで              |
| `top.heading`     | 最初のページの、グループを選ぶ欄の見出し                        |
| `result.heading`  | 結果の見出し。`{name}` で始め、そこに回答者の名前が入る         |
| `fileName`        | PDF と CSV のファイル名。`{name}` に名前、`{date}` に日付が入る |
| `csv.itemHeading` | CSV の、項目の列の見出し                                        |

アイコンは、[Font Awesome](https://fontawesome.com/search?ic=free) の無料版から選び、\
`fa-solid fa-comments` のように、公式のクラス名で書きます。

### 確かめて、反映する

書き間違いが無いかを確かめます。

```bash
docker compose run --rm validate
```

間違いがあると、場所と直し方が出ます。

```
定義ファイルに 1 件の間違いがあります。

survey.json の alwaysShownGroups[0].label
  空欄や、先頭・末尾の空白、改行・タブなどの制御文字は使えません。
```

間違いが無くなったら、反映します。変えたファイルで、コマンドが違います。

| 変えたファイル                               | 反映するコマンド                      |
| -------------------------------------------- | ------------------------------------- |
| `.env`（`SURVEY_DIR` など）                  | `docker compose up -d`                |
| `survey.json`・`display.json`・`config.json` | `docker compose restart survey-sheet` |

`survey.json` を変えて反映すると、回答の途中だった人は、最初からになります。\
保存済みのシートは、回答したときの設問のまま、期限まで表示できます。

## 3. 設定を変える

### `config.json`

| 項目                | 内容                           | 範囲   | 書かないとき |
| ------------------- | ------------------------------ | ------ | ------------ |
| `userNameMaxLength` | 回答者の名前の文字数の上限     | 1〜100 | 20           |
| `sheetExpiryDays`   | 保存したシートを消すまでの日数 | 1〜365 | 5            |

シートは、回答者が URL・PDF・CSV のどれかを選んだときに保存されます。\
期限を過ぎると開けなくなり、毎日午前3時にまとめて消えます。

### `.env`

| 項目                  | 内容                                                   | 書かないとき |
| --------------------- | ------------------------------------------------------ | ------------ |
| `SURVEY_DIR`          | 使うアンケートのフォルダ                               | 起動しない   |
| `PUBLIC_URL`          | 回答者が開く URL。共有 URL とダウンロードの URL に使う | 起動しない   |
| `DB_PASSWORD`         | DB のパスワード                                        | 起動しない   |
| `APP_PORT`            | 画面を公開するポート                                   | `8080`       |
| `TZ`                  | 時間帯。ファイル名の日付と、シートを消す時刻に使う     | `UTC`        |
| `PDF_MAX_CONCURRENCY` | 同時に作る PDF の数（1〜6）                            | `2`          |
| `PDF_MAX_QUEUE_SIZE`  | 順番を待てる PDF の数（0〜100）                        | `10`         |
| `GOTENBERG_MEMORY`    | PDF を作る Gotenberg が使えるメモリの上限              | `768m`       |

`APP_PORT` を変えたら、`PUBLIC_URL` のポートも合わせてください。

## 4. 公開する

ほかの人が開けるようにするときは、`PUBLIC_URL` を、回答者が開く URL に変えます。\
`localhost` のままだと、共有 URL をほかの人が開けません。

回答してよい人が限られるときは、ネットワークやプロキシの側で絞ってください。

### HTTPS にする

HTTPS は、前に置いたプロキシで受けます。\
同じサーバーに [Caddy](https://caddyserver.com/) を入れて使う例です。

`.env` では、アプリのポートを、同じサーバーの中からだけ届くようにします。

```bash
PUBLIC_URL=https://survey.example.com
APP_PORT=127.0.0.1:8080
```

`Caddyfile` には、次のように書きます。

```
survey.example.com {
  reverse_proxy localhost:8080
}
```

## 5. 運用する

### バックアップする

DB の中身を、`backup.dump` に書き出します。

```bash
docker compose exec db pg_dump -U survey_sheet -d survey_sheet -Fc -f /tmp/backup.dump
docker compose cp db:/tmp/backup.dump ./backup.dump
```

`.env`・`config.json`・`surveys/` も、一緒に控えておいてください。

### バックアップから戻す

今の DB の中身は、バックアップの内容に置き換わります。

```bash
docker compose stop survey-sheet
docker compose up -d --wait db
docker compose cp ./backup.dump db:/tmp/backup.dump
docker compose exec db pg_restore -U survey_sheet -d survey_sheet --clean --if-exists /tmp/backup.dump
docker compose up -d
```

### 新しいリリースに上げる

1. [リリースのページ](https://github.com/masa2401/survey-sheet/releases)で、直すものが無いかを読む
2. バックアップを取る
3. 新しい一式を別のフォルダに展開し、`compose.yaml` と `schema/` だけを差し替える
4. `docker compose run --rm validate` で確かめ、`docker compose up -d` で起動する

`.env`・`config.json`・`surveys/` は、そのまま使います。\
一式を上から展開すると、`config.json` が初期値に戻るので注意してください。

バージョンは `1.2.3` の形です。1つ目の数字が変わったリリースでは、\
`.env`・`config.json`・`survey.json`・`display.json` を直す必要があります。

### DB のパスワードを変える

DB のパスワードは、初めて起動したときに決まります。\
後から変えるときは、DB の側を変えてから、`.env` を同じ値にします。

```bash
docker compose exec db psql -U survey_sheet -d survey_sheet -c "ALTER USER survey_sheet PASSWORD '新しいパスワード'"
docker compose up -d
```

2行目は、`.env` の `DB_PASSWORD` を書き換えた後に実行します。

### PDF を同時に多く作れるようにする

PDF は2件ずつ作り、10件まで順番を待てます。あふれた分は失敗になり、\
回答者が画面からやり直せます。

同時に作る数を増やすときは、`.env` でメモリの上限も合わせます。

| `PDF_MAX_CONCURRENCY` | `GOTENBERG_MEMORY` の目安 |
| --------------------- | ------------------------- |
| 1〜3                  | `768m`                    |
| 4                     | `1g`                      |
| 5〜6                  | `1536m`                   |

アプリは 512MB、DB は 256MB を上限にしています。

## 困ったとき

まず、`docker compose ps` とログを見てください。

```bash
docker compose logs --tail 50 survey-sheet
```

| 出るメッセージや様子                                     | 原因と直し方                                                                                               |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `required variable DB_PASSWORD is missing a value`       | `.env` が無いか、`DB_PASSWORD` が空です。`.env` に書いてください                                           |
| `bind source path does not exist`                        | `SURVEY_DIR` のフォルダか、`config.json` がありません。パスを確かめてください                              |
| `port is already allocated`                              | ポートがほかで使われています。`APP_PORT` と `PUBLIC_URL` を変えてください                                  |
| `password authentication failed for user "survey_sheet"` | `.env` と DB のパスワードが違います。「[DB のパスワードを変える](#db-のパスワードを変える)」を見てください |
| 画面が開かず、`survey-sheet` が再起動を繰り返す          | ログに出ている間違いを直してください。定義ファイルと `config.json` は、検証コマンドでも確かめられます      |
| 共有 URL が `localhost` になっている                     | `PUBLIC_URL` を、回答者が開く URL に変えてください                                                         |
| 混んだときに、一部の PDF の生成が失敗する                | 「[PDF を同時に多く作れるようにする](#pdf-を同時に多く作れるようにする)」を見てください                    |

## ライセンス

[MIT ライセンス](LICENSE)で公開しています。

同梱しているライブラリとアイコンのライセンスは、イメージの中にあります。

```bash
docker compose exec survey-sheet ls licenses
docker compose exec survey-sheet cat licenses/frontend.md
```
