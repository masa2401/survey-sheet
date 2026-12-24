#!/usr/bin/env bash
# 管理者に渡す設定ファイル一式（survey-sheet.zip と survey-sheet.tar.gz）を作る
# 使い方：bundle.sh <イメージの名前:バージョン> <出力先（まだ無いフォルダ）>
set -euo pipefail

image=$1
out=$2
root=$(cd "$(dirname "$0")/../.." && pwd)
bundle=$out/survey-sheet

mkdir "$out" "$bundle"
cp "$root/LICENSE" "$root/config.json" "$root/distribution/.env.example" "$bundle/"
cp -R "$root/schema" "$root/surveys" "$bundle/"
find "$bundle" -name .DS_Store -delete

sed "s|image: &image survey-sheet:local|image: \&image $image|" "$root/distribution/compose.yaml" > "$bundle/compose.yaml"
if ! grep -qF "image: &image $image" "$bundle/compose.yaml"; then
  echo "compose.yaml のイメージの名前を置き換えられませんでした。" >&2
  exit 1
fi

cd "$out"
zip -qr survey-sheet.zip survey-sheet
tar czf survey-sheet.tar.gz survey-sheet
