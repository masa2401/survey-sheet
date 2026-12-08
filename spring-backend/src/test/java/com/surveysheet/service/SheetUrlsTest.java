package com.surveysheet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.surveysheet.exception.StartupException;

class SheetUrlsTest {

  private static final UUID ID = UUID.fromString("0b6f3c1e-8a52-4d0e-9c1a-2f4b7d9e6a31");

  @Test
  @DisplayName("共有 URL を組み立てる。末尾の / は取り除く")
  void buildsShareUrl() {
    assertThat(new SheetUrls("https://survey.example.com/", "", "").share(ID))
        .isEqualTo("https://survey.example.com/#/result?id=" + ID);
  }

  @Test
  @DisplayName("パスの付いた URL にも置ける")
  void keepsPath() {
    assertThat(new SheetUrls("http://localhost:5173/survey", "", "").share(ID))
        .isEqualTo("http://localhost:5173/survey/#/result?id=" + ID);
  }

  @Test
  @DisplayName("CSV と PDF のダウンロードの URL は、API_PUBLIC_URL から組み立てる。末尾の / は取り除く")
  void buildsDownloadUrls() {
    SheetUrls urls = new SheetUrls("http://localhost:5173", "http://localhost:8080/", "");

    assertThat(urls.csvDownload(ID)).isEqualTo("http://localhost:8080/api/sheets/" + ID + "/csv");
    assertThat(urls.pdfDownload(ID)).isEqualTo("http://localhost:8080/api/sheets/" + ID + "/pdf");
  }

  @Test
  @DisplayName("描画役が開く URL は、PDF_PAGE_URL から、共有 URL と同じ形で組み立てる")
  void buildsPdfPageUrl() {
    assertThat(new SheetUrls("http://localhost:8080", "", "http://app:8080/").pdfPage(ID))
        .isEqualTo("http://app:8080/#/result?id=" + ID);
  }

  @ParameterizedTest
  @ValueSource(strings = { "", "  " })
  @DisplayName("API_PUBLIC_URL と PDF_PAGE_URL が未設定なら、PUBLIC_URL と同じにする")
  void usesPublicUrlByDefault(String value) {
    SheetUrls urls = new SheetUrls("https://survey.example.com", value, value);

    assertThat(urls.csvDownload(ID)).isEqualTo("https://survey.example.com/api/sheets/" + ID + "/csv");
    assertThat(urls.pdfPage(ID)).isEqualTo("https://survey.example.com/#/result?id=" + ID);
  }

  @ParameterizedTest
  @ValueSource(strings = { "", "  " })
  @DisplayName("PUBLIC_URL が未設定なら、起動を止める")
  void rejectsMissing(String value) {
    assertThatThrownBy(() -> new SheetUrls(value, "http://localhost:8080", ""))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("環境変数 PUBLIC_URL が設定されていません");
  }

  @ParameterizedTest
  @ValueSource(strings = { "survey.example.com", "ftp://survey.example.com", "https://", "https://a.com/?x=1",
      "https://a.com/#/top", "https://a b.com" })
  @DisplayName("PUBLIC_URL が http か https の URL として読めなければ、起動を止める")
  void rejectsInvalid(String value) {
    assertThatThrownBy(() -> new SheetUrls(value, "", ""))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("PUBLIC_URL は、http か https で始まる URL にしてください");
  }

  @ParameterizedTest
  @ValueSource(strings = { "api.example.com", "ftp://api.example.com", "https://a.com/#/top" })
  @DisplayName("API_PUBLIC_URL が http か https の URL として読めなければ、起動を止める")
  void rejectsInvalidApiPublicUrl(String value) {
    assertThatThrownBy(() -> new SheetUrls("https://survey.example.com", value, ""))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("API_PUBLIC_URL は、http か https で始まる URL にしてください");
  }

  @ParameterizedTest
  @ValueSource(strings = { "app:8080", "ftp://app", "http://app:8080/#/top" })
  @DisplayName("PDF_PAGE_URL が http か https の URL として読めなければ、起動を止める")
  void rejectsInvalidPdfPageUrl(String value) {
    assertThatThrownBy(() -> new SheetUrls("https://survey.example.com", "", value))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("PDF_PAGE_URL は、http か https で始まる URL にしてください");
  }
}
