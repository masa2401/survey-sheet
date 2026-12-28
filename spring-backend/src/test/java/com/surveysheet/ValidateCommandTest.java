package com.surveysheet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeFalse;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class ValidateCommandTest {

  private static final String SAMPLE_DIR = "../surveys/skill-sheet";

  private final ByteArrayOutputStream out = new ByteArrayOutputStream();
  private final ByteArrayOutputStream err = new ByteArrayOutputStream();

  private int run(String surveyDir) {
    return ValidateCommand.run(surveyDir,
        new PrintStream(out, true, StandardCharsets.UTF_8),
        new PrintStream(err, true, StandardCharsets.UTF_8));
  }

  private String out() {
    return out.toString(StandardCharsets.UTF_8);
  }

  private String err() {
    return err.toString(StandardCharsets.UTF_8);
  }

  @Test
  @DisplayName("間違いが無い場合、アプリの名前を含むメッセージを出力して終了コード 0 を返す")
  void passesValidFiles() {
    assertThat(run(SAMPLE_DIR)).isZero();
    assertThat(out()).isEqualTo("定義ファイル（スキルシート作成ページ）に、問題はありません。\n");
    assertThat(err()).isEmpty();
  }

  @Test
  @DisplayName("間違いがある場合、起動時と同じエラーの一覧を出力して終了コード 1 を返す")
  void reportsErrors(@TempDir Path dir) throws IOException {
    Files.writeString(dir.resolve("survey.json"), "{}");
    Files.writeString(dir.resolve("display.json"), "{}");

    assertThat(run(dir.toString())).isEqualTo(1);
    assertThat(err()).startsWith("定義ファイルに 2 件の間違いがあります。\n\n");
    assertThat(out()).isEmpty();
  }

  @Test
  @DisplayName("定義ファイルを読み込めない場合、エラーメッセージを出力して終了コード 1 を返す")
  void reportsUnreadableFile(@TempDir Path dir) throws IOException {
    Path survey = Files.writeString(dir.resolve("survey.json"), "{}");
    Files.writeString(dir.resolve("display.json"), "{}");
    Files.setPosixFilePermissions(survey, Set.of());
    assumeFalse(Files.isReadable(survey), "root ユーザーは権限に関係なく読み取れるためスキップ");

    assertThat(run(dir.toString())).isEqualTo(1);
    assertThat(err()).isEqualTo("定義ファイルを読み込めませんでした（" + survey + "）。読み取り権限やファイルの状態を確認してください。\n");
    assertThat(out()).isEmpty();
  }

  @Test
  @DisplayName("SURVEY_DIR が未設定の場合、起動時と同じメッセージを出力して終了コード 1 を返す")
  void reportsStartupMessage() {
    assertThat(run("")).isEqualTo(1);
    assertThat(err()).isEqualTo("環境変数 SURVEY_DIR が設定されていません。定義ファイルを置いたフォルダを指定してください。\n");
  }
}
