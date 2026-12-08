package com.surveysheet.service;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import com.surveysheet.exception.StartupException;

/** 利用者に渡す URL と、描画役が開く URL を、環境変数（PUBLIC_URL・API_PUBLIC_URL・PDF_PAGE_URL）から組み立てる */
@Component
public class SheetUrls {

  private final String base;
  private final String apiBase;
  private final String pdfPageBase;

  public SheetUrls(@Value("${app.public-url:}") String publicUrl,
      @Value("${app.api-public-url:}") String apiPublicUrl,
      @Value("${app.pdf-page-url:}") String pdfPageUrl) {
    if (publicUrl.isBlank()) {
      throw new StartupException("環境変数 PUBLIC_URL が設定されていません。利用者が開く画面の URL（例：https://survey.example.com）を指定してください。");
    }
    this.base = parse("PUBLIC_URL", publicUrl);
    // 未設定なら、画面と API を同じところから配信する（同一デプロイ）
    this.apiBase = apiPublicUrl.isBlank() ? base : parse("API_PUBLIC_URL", apiPublicUrl);
    // 未設定なら、描画役も利用者と同じ URL を開く（フロントを別にデプロイしたときなど）
    this.pdfPageBase = pdfPageUrl.isBlank() ? base : parse("PDF_PAGE_URL", pdfPageUrl);
  }

  public String share(UUID sheetId) {
    return base + resultPath(sheetId);
  }

  public String pdfPage(UUID sheetId) {
    return pdfPageBase + resultPath(sheetId);
  }

  public String csvDownload(UUID sheetId) {
    return apiBase + "/api/sheets/" + sheetId + "/csv";
  }

  public String pdfDownload(UUID sheetId) {
    return apiBase + "/api/sheets/" + sheetId + "/pdf";
  }

  private static String resultPath(UUID sheetId) {
    return "/#/result?id=" + sheetId;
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
