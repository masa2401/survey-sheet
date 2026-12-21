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
import org.junit.jupiter.params.provider.CsvSource;

class IconServiceTest {

  private static final Path SAMPLE_SURVEY = Path.of("../surveys/skill-sheet/survey.json");

  private static IconService service(Path dir, String display) throws IOException {
    Files.copy(SAMPLE_SURVEY, dir.resolve("survey.json"));
    Files.writeString(dir.resolve("display.json"), display);
    return new IconService(new DefinitionService(dir.toString(), "20"));
  }

  @Test
  @DisplayName("アイコンの名前を、/api/icons/ の下の形ごとの URL にする")
  void buildsUrls(@TempDir Path dir) throws IOException {
    IconService service = service(dir, """
        {
          "appIcon": "fa-regular fa-heart",
          "groupIcons": { "common": "fa-solid fa-laptop", "engineer": "fa-brands fa-github" }
        }
        """);

    assertThat(service.getUrls().app()).isEqualTo("/api/icons/regular/heart.svg");
    assertThat(service.getUrls().groups()).isEqualTo(Map.of(
        "common", "/api/icons/solid/laptop.svg",
        "engineer", "/api/icons/brands/github.svg"));
  }

  @Test
  @DisplayName("アイコンを書かなければ、URL は無い")
  void hasNoUrlsWithoutIcons(@TempDir Path dir) throws IOException {
    IconService service = service(dir, "{}");

    assertThat(service.getUrls().app()).isNull();
    assertThat(service.getUrls().groups()).isEmpty();
  }

  @Test
  @DisplayName("Font Awesome の SVG を、作者の表示のコメントを残したまま読む")
  void readsSvg(@TempDir Path dir) throws IOException {
    IconService service = service(dir, "{}");

    assertThat(service.read("solid", "laptop.svg")).hasValueSatisfying(
        content -> assertThat(new String(content, StandardCharsets.UTF_8)).startsWith("<svg")
            .contains("Font Awesome Free", "CC BY 4.0"));
    assertThat(service.read("solid", "missing.svg")).isEmpty();
  }

  @ParameterizedTest
  @CsvSource({ ".., LICENSE.txt", "solid, ../brands/github.svg", "solid, ..svg", "solid, laptop", "other, laptop.svg" })
  @DisplayName("形とファイル名の規則に合わないパスは読まない（SVG のフォルダの外を返さない）")
  void rejectsOtherPaths(String style, String fileName, @TempDir Path dir) throws IOException {
    assertThat(service(dir, "{}").read(style, fileName)).isEmpty();
  }
}
