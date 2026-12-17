package com.surveysheet.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class IconServiceTest {

  private static final Path SAMPLE_SURVEY = Path.of("../surveys/skill-sheet/survey.json");
  private static final String SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\"/>";

  private static IconService service(Path dir, String display) throws IOException {
    Files.copy(SAMPLE_SURVEY, dir.resolve("survey.json"));
    Files.writeString(dir.resolve("display.json"), display);
    Files.createDirectories(dir.resolve("icons"));
    Files.writeString(dir.resolve("icons/logo.svg"), SVG);
    Files.writeString(dir.resolve("icons/briefcase.svg"), SVG);
    return new IconService(dir.toString(), new DefinitionService(dir.toString(), "20"));
  }

  @Test
  @DisplayName("ファイルがあるアイコンは、/api/icons/ の URL にする")
  void buildsUrlsForExistingFiles(@TempDir Path dir) throws IOException {
    IconService service = service(dir,
        "{ \"appIcon\": \"logo.svg\", \"groupIcons\": { \"common\": \"briefcase.svg\" } }");

    assertThat(service.getUrls().app()).isEqualTo("/api/icons/logo.svg");
    assertThat(service.getUrls().groups()).isEqualTo(Map.of("common", "/api/icons/briefcase.svg"));
  }

  @Test
  @DisplayName("ファイルが無いアイコンは、起動を止めずに URL を付けない（app は null、groups は省く）")
  void skipsMissingFiles(@TempDir Path dir) throws IOException {
    IconService service = service(dir,
        "{ \"appIcon\": \"missing.svg\", \"groupIcons\": { \"common\": \"briefcase.svg\", \"engineer\": \"missing.svg\" } }");

    assertThat(service.getUrls().app()).isNull();
    assertThat(service.getUrls().groups()).isEqualTo(Map.of("common", "/api/icons/briefcase.svg"));
  }

  @Test
  @DisplayName("アイコンを書かなければ、URL は無い")
  void hasNoUrlsWithoutIcons(@TempDir Path dir) throws IOException {
    IconService service = service(dir, "{}");

    assertThat(service.getUrls().app()).isNull();
    assertThat(service.getUrls().groups()).isEmpty();
  }

  @Test
  @DisplayName("icons フォルダの SVG を読む")
  void readsSvg(@TempDir Path dir) throws IOException {
    IconService service = service(dir, "{}");

    assertThat(service.read("logo.svg")).hasValueSatisfying(
        content -> assertThat(new String(content, StandardCharsets.UTF_8)).isEqualTo(SVG));
    assertThat(service.read("missing.svg")).isEmpty();
  }

  @ParameterizedTest
  @ValueSource(strings = { "..svg", "survey.json", "display.json", "logo.svg.bak", "%2e%2e" })
  @DisplayName("ファイル名の規則に合わない名前は読まない（icons フォルダの外や、SVG 以外を返さない）")
  void rejectsOtherNames(String fileName, @TempDir Path dir) throws IOException {
    IconService service = service(dir, "{}");
    Files.writeString(dir.resolve("icons/logo.svg.bak"), SVG);

    assertThat(service.read(fileName)).isEmpty();
  }
}
