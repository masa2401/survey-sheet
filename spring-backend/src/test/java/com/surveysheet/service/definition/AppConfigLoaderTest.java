package com.surveysheet.service.definition;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class AppConfigLoaderTest {

  private static final AppConfigLoader LOADER = new AppConfigLoader();

  private static AppConfig loaded(String config) {
    AppConfigLoader.Result result = LOADER.load(bytes(config));
    assertThat(result).isInstanceOf(AppConfigLoader.Loaded.class);
    return ((AppConfigLoader.Loaded) result).config();
  }

  private static List<DefinitionError> errors(String config) {
    AppConfigLoader.Result result = LOADER.load(bytes(config));
    assertThat(result).isInstanceOf(AppConfigLoader.Invalid.class);
    return ((AppConfigLoader.Invalid) result).errors();
  }

  private static byte[] bytes(String text) {
    return text.getBytes(StandardCharsets.UTF_8);
  }

  @Test
  @DisplayName("同梱の config.json を読み込める")
  void loadsBundledConfig() throws IOException {
    AppConfigLoader.Result result = LOADER.load(Files.readAllBytes(Path.of("../config.json")));

    assertThat(result).isInstanceOf(AppConfigLoader.Loaded.class);
  }

  @Test
  @DisplayName("書いた値を読む")
  void readsValues() {
    assertThat(loaded("""
        { "$schema": "./schema/config.schema.json", "userNameMaxLength": 30, "sheetExpiryDays": 7 }
        """)).isEqualTo(new AppConfig(30, 7));
  }

  @Test
  @DisplayName("書かなかった項目は、既定値（名前の上限20文字、期限5日）にする")
  void appliesDefaults() {
    assertThat(loaded("{}")).isEqualTo(new AppConfig(20, 5));
  }

  @ParameterizedTest
  @CsvSource({
      "userNameMaxLength, 1",
      "userNameMaxLength, 100",
      "sheetExpiryDays, 1",
      "sheetExpiryDays, 365" })
  @DisplayName("範囲の端の値を受け付ける")
  void acceptsBoundaries(String key, int value) {
    AppConfig config = loaded("{ \"" + key + "\": " + value + " }");

    assertThat(key.equals("userNameMaxLength") ? config.userNameMaxLength() : config.sheetExpiryDays())
        .isEqualTo(value);
  }

  @ParameterizedTest
  @CsvSource(delimiter = '|', value = {
      "userNameMaxLength | 0   | 値が0です。1以上にしてください。",
      "userNameMaxLength | 101 | 値が101です。100以下にしてください。",
      "sheetExpiryDays   | 0   | 値が0です。1以上にしてください。",
      "sheetExpiryDays   | 366 | 値が366です。365以下にしてください。",
      "sheetExpiryDays   | 1.5 | 整数で書いてください。",
      "sheetExpiryDays   | \"5\" | 整数で書いてください。" })
  @DisplayName("範囲の外の値と、整数でない値を、キーの場所で示す")
  void rejectsInvalidValues(String key, String value, String message) {
    assertThat(errors("{ \"" + key + "\": " + value + " }"))
        .containsExactly(new DefinitionError("config.json", List.of(key), message));
  }

  @Test
  @DisplayName("知らないキーは、書き間違いとして示す")
  void rejectsUnknownKey() {
    assertThat(errors("{ \"sheetExpiryDay\": 5 }"))
        .containsExactly(new DefinitionError("config.json", List.of(""),
            "「sheetExpiryDay」というキーは使えません。書き間違いがないか確かめてください。"));
  }

  @Test
  @DisplayName("JSON として読めなければ、行と列で示す")
  void rejectsBrokenJson() {
    assertThat(errors("{\n  \"sheetExpiryDays\": 5,\n}"))
        .extracting(DefinitionError::file)
        .containsExactly("config.json");
  }

  @Test
  @DisplayName("エラーの一覧の見出しは、ファイルの種類を示す")
  void reportsWithKind() {
    assertThat(DefinitionError.report("設定ファイル", errors("{ \"sheetExpiryDays\": 0 }"))).isEqualTo("""
        設定ファイルに 1 件の間違いがあります。

        config.json の sheetExpiryDays
          値が0です。1以上にしてください。""");
  }
}
