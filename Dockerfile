# リリースを上げるときは、この番号を変える。画面も、GitHub Actions がこのイメージから取り出す
FROM ghcr.io/masa2401/survey-sheet:1.0.0
COPY survey /app/survey
