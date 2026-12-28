package com.surveysheet.service.definition;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URISyntaxException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class IconSchemaTest {

  @Test
  @DisplayName("icons.schema.json の一覧は、アプリに同梱した Font Awesome の SVG と一致する")
  void matchesBundledIcons() throws IOException, URISyntaxException {
    JsonNode schema = JsonMapper.builder().build().readTree(Files.readString(Path.of("../schema/icons.schema.json")));
    List<String> names = schema.path("enum").valueStream().map(JsonNode::stringValue).toList();

    assertThat(names).isNotEmpty().containsExactlyInAnyOrderElementsOf(bundledIcons());
  }

  private static List<String> bundledIcons() throws IOException, URISyntaxException {
    Path dir = Path.of(IconSchemaTest.class.getResource("/font-awesome/svgs").toURI());
    try (Stream<Path> files = Files.walk(dir)) {
      return files.filter(Files::isRegularFile)
          .map(file -> "fa-" + file.getParent().getFileName() + " fa-"
              + file.getFileName().toString().replaceFirst("\\.svg$", ""))
          .toList();
    }
  }
}
