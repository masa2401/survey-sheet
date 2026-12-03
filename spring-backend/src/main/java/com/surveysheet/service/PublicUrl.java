package com.surveysheet.service;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.surveysheet.exception.StartupException;

/** 利用者が開く画面の URL（PUBLIC_URL）から、利用者に渡す URL を組み立てる */
@Component
public class PublicUrl {

  private final String base;

  public PublicUrl(@Value("${app.public-url:}") String value) {
    this.base = parse(value);
  }

  public String share(UUID sheetId) {
    return base + "/#/result?id=" + sheetId;
  }

  private static String parse(String value) {
    String trimmed = value.trim();
    if (trimmed.isEmpty()) {
      throw new StartupException("環境変数 PUBLIC_URL が設定されていません。利用者が開く画面の URL（例：https://survey.example.com）を指定してください。");
    }
    try {
      URI uri = new URI(trimmed);
      boolean http = "http".equals(uri.getScheme()) || "https".equals(uri.getScheme());
      if (http && uri.getHost() != null && uri.getQuery() == null && uri.getFragment() == null) {
        return trimmed.replaceAll("/+$", "");
      }
    } catch (URISyntaxException e) {
      // 下の例外にまとめる
    }
    throw new StartupException("PUBLIC_URL は、http か https で始まる URL にしてください（今の値：" + value + "）。");
  }
}
