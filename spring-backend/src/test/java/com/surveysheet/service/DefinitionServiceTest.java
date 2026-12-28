package com.surveysheet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.surveysheet.exception.StartupException;

class DefinitionServiceTest {

  private static final String SAMPLE_DIR = "../surveys/skill-sheet";

  @Test
  @DisplayName("SURVEY_DIR の定義ファイルを読み込む")
  void loadsDefinition() {
    DefinitionService service = new DefinitionService(SAMPLE_DIR);

    assertThat(service.getDefinition().version()).hasSize(64);
  }

  @Test
  @DisplayName("SURVEY_DIR が未設定の場合、起動を止める")
  void rejectsMissingSurveyDir() {
    assertThatThrownBy(() -> new DefinitionService(""))
        .isInstanceOf(StartupException.class)
        .hasMessageContaining("SURVEY_DIR が設定されていません");
  }

  @Test
  @DisplayName("SURVEY_DIR のフォルダが無い場合、起動を止める")
  void rejectsMissingDirectory(@TempDir Path dir) {
    String missing = dir.resolve("missing").toString();

    assertThatThrownBy(() -> new DefinitionService(missing))
        .isInstanceOf(StartupException.class)
        .hasMessage("SURVEY_DIR のフォルダが見つかりません（" + missing + "）。");
  }

  @Test
  @DisplayName("定義ファイルが無い場合、無いファイルをまとめて示す")
  void rejectsMissingFiles(@TempDir Path dir) {
    assertThatThrownBy(() -> new DefinitionService(dir.toString()))
        .isInstanceOf(StartupException.class)
        .hasMessage("SURVEY_DIR のフォルダに survey.json・display.json がありません（" + dir + "）。");
  }

  @Test
  @DisplayName("定義ファイルに間違いがある場合、エラーの一覧を示して起動を止める")
  void rejectsInvalidDefinition(@TempDir Path dir) throws IOException {
    Files.writeString(dir.resolve("survey.json"), "{}");
    Files.writeString(dir.resolve("display.json"), "{}");

    assertThatThrownBy(() -> new DefinitionService(dir.toString()))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("定義ファイルに 2 件の間違いがあります。");
  }
}
