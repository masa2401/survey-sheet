package com.surveysheet.service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.surveysheet.service.definition.Display;

import lombok.Getter;
import lombok.extern.slf4j.Slf4j;

/** 表示設定で指定したアイコンの SVG を、SURVEY_DIR の icons フォルダから配る */
@Slf4j
@Service
public class IconService {

  static final String URL_PREFIX = "/api/icons/";

  // display.schema.json の iconFile と同じ規則。フォルダの外を指す名前を通さない
  private static final Pattern FILE_NAME = Pattern.compile("[A-Za-z0-9_-]+\\.svg");

  private final Path dir;

  @Getter
  private final IconUrls urls;

  public IconService(@Value("${survey.dir:}") String surveyDir, DefinitionService definitionService) {
    this.dir = Path.of(surveyDir).resolve("icons");
    Display display = definitionService.getDefinition().display();
    Map<String, String> groups = new LinkedHashMap<>();
    display.groupIcons().forEach((groupId, fileName) -> {
      String url = url(fileName);
      if (url != null) {
        groups.put(groupId, url);
      }
    });
    this.urls = new IconUrls(url(display.appIcon()), Map.copyOf(groups));
  }

  public Optional<byte[]> read(String fileName) {
    if (!FILE_NAME.matcher(fileName).matches()) {
      return Optional.empty();
    }
    Path file = dir.resolve(fileName);
    if (!Files.isRegularFile(file)) {
      return Optional.empty();
    }
    try {
      return Optional.of(Files.readAllBytes(file));
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  // ファイルが無くても起動は止めず、そのアイコンを出さないだけにする
  private String url(String fileName) {
    if (fileName == null) {
      return null;
    }
    if (!Files.isRegularFile(dir.resolve(fileName))) {
      log.warn("アイコンのファイルが見つかりません（icons/{}）。このアイコンは表示しません", fileName);
      return null;
    }
    return URL_PREFIX + fileName;
  }

  /** 定義の API で返すアイコンの URL。ファイルが無いものは、app は null、groups は項目ごと省く */
  public record IconUrls(String app, Map<String, String> groups) {
  }
}
