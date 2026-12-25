# スキルシート作成ページの公開用の設定

survey-sheet の利用例として公開している、スキルシート作成ページの設定です。\
アプリのソースコードと導入手順は、`main` ブランチにあります。

このブランチは `main` と履歴を共有しません。`main` を取り込む必要はありません。

## 構成

画面は Vercel、バックエンドは Railway で動かします。\
どちらも、GHCR で公開しているリリースのイメージから作ります。

```
deploy ブランチへのプッシュ → GitHub Actions
  1. イメージから画面のファイルを取り出す
  2. Railway：イメージに設問の定義を足して動かす
  3. Vercel：2が起動したら、画面のファイルを置く

回答者 → Vercel（画面）─ /api だけ中継 → Railway：survey-sheet ─ PostgreSQL
                                                    └→ gotenberg（内部だけ）
```

| ファイル                            | 内容                                                  |
| ----------------------------------- | ----------------------------------------------------- |
| `Dockerfile`                        | 使うリリースの番号と、設問の定義の追加                |
| `survey/`                           | 設問の定義と表示設定（`surveys/skill-sheet/` の写し） |
| `vercel.json`                       | `/api` の中継と、キャッシュの設定（中継先は仮の値）   |
| `.github/workflows/deploy-site.yml` | Railway と Vercel へのデプロイ                        |

## 新しいリリースに上げる

1. `Dockerfile` の `FROM` の番号を変えて、`deploy` ブランチにプッシュする
2. Actions の「Deploy site」が終わるのを待つ
3. 公開中のページで、回答・URL 共有・PDF・CSV を確かめる

- リリースの番号の1桁目が変わったときは、`survey/` も新しい形に直す
- `main` のサンプルの定義の変更は、`survey/` に写すまで反映されない
- 番号を戻してプッシュすると、画面とバックエンドは前のリリースに戻る。DB の形は戻らない
- 新しいバックエンドが起動しなければ、そこで止まり、画面もバックエンドも前のリリースのまま動く
- `README.md` だけの変更では、デプロイしない
- `deploy-site.yml` で使う actions と、Vercel・Railway の CLI の番号は、自動では更新されない

変更なしでデプロイし直すときは、次のコマンドを使います。\
`main` に無いワークフローなので、Actions の画面に実行のボタンは出ません。

```bash
gh workflow run deploy-site.yml --ref deploy
```

## Railway の設定

1つのプロジェクトに、次の3つのサービスを置きます。\
内部の URL に使うので、サービスの名前はこのとおりにします。\
リージョンは、3つとも Southeast Asia（Singapore）に揃えます。

### `Postgres`

Railway の PostgreSQL を、既定の設定のまま使います。

### `gotenberg`

- イメージ：`gotenberg/gotenberg:9.12.0-chromium`
- 公開の URL は付けない
- 変数

```
CHROMIUM_ALLOW_LIST=^http://survey-sheet\.railway\.internal:8080/.*,^https://fonts\.(googleapis|gstatic)\.com/.*
CHROMIUM_IDLE_SHUTDOWN_TIMEOUT=1m
```

`CHROMIUM_ALLOW_LIST` は、Gotenberg が開いてよい URL です。\
`CHROMIUM_IDLE_SHUTDOWN_TIMEOUT` は、使っていない Chromium を止めるまでの時間です。

### `survey-sheet`

- ソース：このリポジトリの `deploy` ブランチ。Railway の自動デプロイは使わず、GitHub Actions が更新する
- Healthcheck：HTTP で `/`（起動の成否を、これで判定する）
- 公開の URL のポート：8080
- 変数

```
PORT=8080
PUBLIC_URL=（Vercel の URL）
PDF_PAGE_URL=http://survey-sheet.railway.internal:8080
GOTENBERG_URL=http://gotenberg.railway.internal:3000
SPRING_DATASOURCE_URL=jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}
SPRING_DATASOURCE_USERNAME=${{Postgres.PGUSER}}
SPRING_DATASOURCE_PASSWORD=${{Postgres.PGPASSWORD}}
TZ=Asia/Tokyo
JAVA_TOOL_OPTIONS=-Xms8m -Xmx128m -XX:+UseSerialGC
```

`JAVA_TOOL_OPTIONS` は、配布用の compose（メモリの上限 512MB）で動かすときと同じ値です。

### 使用量の上限

ワークスペースの Usage の画面で、Compute のハードリミットを設定します（最低10ドル）。\
上限に達すると、すべてのサービスが止まります。

## Vercel の設定

- Git のリポジトリとは連携しない（デプロイは GitHub Actions から行う）
- Firewall に、回数制限のルールを1つ作る
  - 条件：Request Path が、次のどれか（Is any of）
    - `/api/sheets/share`
    - `/api/sheets/pdf`
    - `/api/sheets/csv`
  - 制限：IP アドレスごとに、10分間に20回（Fixed Window、超えたら 429）

## GitHub の秘密の値

| 名前                | 内容                                                |
| ------------------- | --------------------------------------------------- |
| `BACKEND_URL`       | Railway の `survey-sheet` の URL（末尾の `/` なし） |
| `RAILWAY_TOKEN`     | Railway のプロジェクトトークン                      |
| `VERCEL_TOKEN`      | Vercel のアクセストークン（このプロジェクトに絞る） |
| `VERCEL_ORG_ID`     | Vercel のチームの ID                                |
| `VERCEL_PROJECT_ID` | Vercel のプロジェクトの ID                          |

`BACKEND_URL` は、デプロイのときに `vercel.json` の仮の値と置き換えます。\
直接呼ばれると Vercel の回数制限が効かないので、このリポジトリには書きません。\
中継先を変えるときは、`BACKEND_URL` を変えてから、デプロイし直します。
