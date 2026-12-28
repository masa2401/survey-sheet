package com.surveysheet.service;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

import com.surveysheet.service.definition.Display;

import lombok.Getter;

/** 表示設定で指定したアイコンの URL を組み立て、アプリに同梱した Font Awesome の SVG を配信する */
@Service
public class IconService {

  static final String URL_PREFIX = "/api/icons/";

  private static final String SVG_DIR = "font-awesome/svgs/";

  // 例：fa-solid fa-laptop
  private static final Pattern ICON = Pattern.compile("fa-(solid|regular|brands) fa-([a-z0-9-]+)");

  // SVG のフォルダ外を指すパスを拒否する
  private static final Pattern PATH = Pattern.compile("(solid|regular|brands)/[a-z0-9-]+\\.svg");

  @Getter
  private final IconUrls urls;

  public IconService(DefinitionService definitionService) {
    Display display = definitionService.getDefinition().display();
    Map<String, String> groups = new LinkedHashMap<>();
    display.groupIcons().forEach((groupId, icon) -> groups.put(groupId, url(icon)));
    this.urls = new IconUrls(display.appIcon() == null ? null : url(display.appIcon()), Map.copyOf(groups));
  }

  public Optional<byte[]> read(String style, String fileName) {
    String path = style + "/" + fileName;
    if (!PATH.matcher(path).matches()) {
      return Optional.empty();
    }
    try (InputStream in = IconService.class.getClassLoader().getResourceAsStream(SVG_DIR + path)) {
      return in == null ? Optional.empty() : Optional.of(in.readAllBytes());
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static String url(String icon) {
    Matcher matcher = ICON.matcher(icon);
    if (!matcher.matches()) {
      throw new IllegalStateException("スキーマの検証を通過したアイコンの名前を解析できません（" + icon + "）");
    }
    return URL_PREFIX + matcher.group(1) + "/" + matcher.group(2) + ".svg";
  }

  /** 定義の API で返すアイコンの URL。指定が無い場合、app は null にし、groups にはそのグループのキーを含めない */
  public record IconUrls(String app, Map<String, String> groups) {
  }
}
