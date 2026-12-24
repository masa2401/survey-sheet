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
import com.surveysheet.service.definition.AppConfig;

class AppConfigServiceTest {

  @Test
  @DisplayName("CONFIG_FILE の config.json を読み込む")
  void loadsConfig(@TempDir Path dir) throws IOException {
    Path file = Files.writeString(dir.resolve("config.json"), "{ \"userNameMaxLength\": 30 }");

    assertThat(new AppConfigService(file.toString()).getConfig()).isEqualTo(new AppConfig(30, 5));
  }

  @Test
  @DisplayName("CONFIG_FILE が未設定なら、起動を止める")
  void rejectsMissingConfigFile() {
    assertThatThrownBy(() -> new AppConfigService(""))
        .isInstanceOf(StartupException.class)
        .hasMessageContaining("CONFIG_FILE が設定されていません");
  }

  @Test
  @DisplayName("config.json が無ければ、起動を止める")
  void rejectsMissingFile(@TempDir Path dir) {
    String missing = dir.resolve("config.json").toString();

    assertThatThrownBy(() -> new AppConfigService(missing))
        .isInstanceOf(StartupException.class)
        .hasMessage("config.json がありません（" + missing + "）。");
  }

  @Test
  @DisplayName("config.json の場所がフォルダなら、無いときと同じく起動を止める")
  void rejectsDirectory(@TempDir Path dir) throws IOException {
    String folder = Files.createDirectory(dir.resolve("config.json")).toString();

    assertThatThrownBy(() -> new AppConfigService(folder))
        .isInstanceOf(StartupException.class)
        .hasMessage("config.json がありません（" + folder + "）。");
  }

  @Test
  @DisplayName("config.json に間違いがあれば、エラーの一覧で起動を止める")
  void rejectsInvalidConfig(@TempDir Path dir) throws IOException {
    Path file = Files.writeString(dir.resolve("config.json"), "{ \"sheetExpiryDays\": 0, \"userNameMaxLength\": 0 }");

    assertThatThrownBy(() -> new AppConfigService(file.toString()))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("設定ファイルに 2 件の間違いがあります。");
  }
}
