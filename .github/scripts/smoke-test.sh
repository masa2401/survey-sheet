#!/usr/bin/env bash
# 設定ファイル一式を展開して起動し、検証コマンド・画面・PDF の生成が動作することを確認する
# 使い方：smoke-test.sh <survey-sheet.tar.gz>（ポートは環境変数 APP_PORT で変更できる）
set -euo pipefail

# 最後にボリュームごと削除するため、使用中の環境と重複しない名前に固定する
export COMPOSE_PROJECT_NAME=survey-sheet-smoke
export APP_PORT=${APP_PORT:-8080}
base=http://localhost:$APP_PORT

archive=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
work=$(mktemp -d)
started=
cleanup() {
  code=$?
  if [ -n "$started" ]; then
    if [ "$code" -ne 0 ]; then
      docker compose logs --tail 50
    fi
    docker compose down -v
  fi
  rm -rf "$work"
  exit "$code"
}
trap cleanup EXIT

cd "$work"
tar xzf "$archive"
cd survey-sheet
sed 's/^DB_PASSWORD=$/DB_PASSWORD=smoke-test/' .env.example > .env

started=1
echo "== 検証コマンド"
docker compose run --rm validate

echo "== 起動"
docker compose up -d --wait

echo "== 画面"
curl -fsS "$base/" | grep -F '<div id="app"' > /dev/null

echo "== PDF"
id=$(curl -fsS "$base/api/survey" \
  | jq --arg key "$(uuidgen)" '{
      idempotencyKey: $key, version, userName: "動作確認",
      groups: [.survey.groups[] | {id, questions: [.questions[] | {id, items: [.items[] | {id, value: 3}]}]}]
    }' \
  | curl -fsS -H 'Content-Type: application/json' -d @- "$base/api/sheets/pdf" \
  | jq -r .id)
status=generating
for _ in $(seq 60); do
  status=$(curl -fsS "$base/api/sheets/$id/pdf/status" | jq -r .status)
  [ "$status" = generating ] || break
  sleep 1
done
echo "$status"
[ "$status" = ready ]
curl -fsS -o sheet.pdf "$base/api/sheets/$id/pdf"
[ "$(head -c 5 sheet.pdf)" = '%PDF-' ]

echo "チェック完了"
