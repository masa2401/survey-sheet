package com.surveysheet.service;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.surveysheet.exception.StartupException;

/** 公開の URL（PUBLIC_URL・API_PUBLIC_URL）から、利用者に渡す URL を組み立てる */
@Component
public class PublicUrl {

  private final String base;
  private final String apiBase;

  public PublicUrl(@Value("${app.public-url:}") String publicUrl,
      @Value("${app.api-public-url:}") String apiPublicUrl) {
    if (publicUrl.isBlank()) {
      throw new StartupException("環境変数 PUBLIC_URL が設定されていません。利用者が開く画面の URL（例：https://survey.example.com）を指定してください。");
    }
    this.base = parse("PUBLIC_URL", publicUrl);
    // 未設定なら、画面と API を同じところから配信する（同一デプロイ）
    this.apiBase = apiPublicUrl.isBlank() ? base : parse("API_PUBLIC_URL", apiPublicUrl);
  }

  public String share(UUID sheetId) {
    return base + "/#/result?id=" + sheetId;
  }

  public String csvDownload(UUID sheetId) {
    return apiBase + "/api/sheets/" + sheetId + "/csv";
  }

  private static String parse(String name, String value) {
    String trimmed = value.trim();
    try {
      URI uri = new URI(trimmed);
      boolean http = "http".equals(uri.getScheme()) || "https".equals(uri.getScheme());
      if (http && uri.getHost() != null && uri.getQuery() == null && uri.getFragment() == null) {
        return trimmed.replaceAll("/+$", "");
      }
    } catch (URISyntaxException e) {
      // 下の例外にまとめる
    }
    throw new StartupException(name + " は、http か https で始まる URL にしてください（今の値：" + value + "）。");
  }
}
