package com.surveysheet;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class ValidateCommandTest {

  private static final String SAMPLE_DIR = "../surveys/skill-sheet";
  private static final String CONFIG_FILE = "../config.json";

  private final ByteArrayOutputStream out = new ByteArrayOutputStream();
  private final ByteArrayOutputStream err = new ByteArrayOutputStream();

  @TempDir
  private Path dir;

  private Path brokenSurveyDir;
  private Path brokenConfigFile;

  @BeforeEach
  void writeBrokenFiles() throws IOException {
    brokenSurveyDir = Files.createDirectory(dir.resolve("survey"));
    Files.writeString(brokenSurveyDir.resolve("survey.json"), "{}");
    Files.writeString(brokenSurveyDir.resolve("display.json"), "{}");
    brokenConfigFile = Files.writeString(dir.resolve("config.json"), "{ \"sheetExpiryDays\": 0 }");
  }

  private int run(String surveyDir, String configFile) {
    return ValidateCommand.run(surveyDir, configFile,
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
  @DisplayName("間違いが無ければ、アプリの名前を添えて伝え、0 で終わる")
  void passesValidFiles() {
    assertThat(run(SAMPLE_DIR, CONFIG_FILE)).isZero();
    assertThat(out()).isEqualTo("定義ファイル（スキルシート作成ページ）と設定ファイルに、間違いはありません。\n");
    assertThat(err()).isEmpty();
  }

  @Test
  @DisplayName("定義ファイルと config.json の両方に間違いがあれば、両方の一覧を出し、1 で終わる")
  void reportsBothFiles() {
    assertThat(run(brokenSurveyDir.toString(), brokenConfigFile.toString())).isEqualTo(1);
    assertThat(err())
        .startsWith("定義ファイルに 2 件の間違いがあります。\n\n")
        .contains("\n\n設定ファイルに 1 件の間違いがあります。\n\n");
    assertThat(out()).isEmpty();
  }

  @Test
  @DisplayName("config.json だけに間違いがあれば、その一覧だけを出す")
  void reportsConfigOnly() {
    assertThat(run(SAMPLE_DIR, brokenConfigFile.toString())).isEqualTo(1);
    assertThat(err()).startsWith("設定ファイルに 1 件の間違いがあります。\n\n");
  }

  @Test
  @DisplayName("定義ファイルを読めないときも、起動時と同じ文を出す")
  void reportsStartupMessage() {
    assertThat(run("", CONFIG_FILE)).isEqualTo(1);
    assertThat(err()).isEqualTo("環境変数 SURVEY_DIR が設定されていません。定義ファイルを置いたフォルダを指定してください。\n");
  }
}
