package com.surveysheet.service.pdf;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withBadRequest;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.nio.charset.StandardCharsets;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import com.surveysheet.exception.StartupException;

class GotenbergPdfRendererTest {

  private static final String PAGE = "http://app:8080/#/result?id=abc";

  private final RestClient.Builder builder = RestClient.builder();
  private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

  @Test
  @DisplayName("結果ページの URL と、A4・余白・印刷用の表示・ライトモード・待ち合わせの式を送り、PDF の本文を返す")
  void sendsPageUrlAndOptions() {
    byte[] pdf = "%PDF-1.7".getBytes(StandardCharsets.US_ASCII);
    server.expect(requestTo("http://gotenberg:3000/forms/chromium/convert/url"))
        .andExpect(method(HttpMethod.POST))
        .andExpect(content().multipartDataContains(Map.of(
            "url", PAGE,
            "waitForExpression", GotenbergPdfRenderer.WAIT_FOR_EXPRESSION,
            "paperSize", "A4",
            "marginTop", "15mm",
            "marginBottom", "15mm",
            "marginLeft", "10mm",
            "marginRight", "10mm",
            "emulatedMediaType", "print",
            "emulatedMediaFeatures", "{\"prefers-color-scheme\":\"light\"}")))
        .andRespond(withSuccess(pdf, MediaType.APPLICATION_PDF));

    assertThat(new GotenbergPdfRenderer(builder, "http://gotenberg:3000/").render(PAGE)).isEqualTo(pdf);
    server.verify();
  }

  @Test
  @DisplayName("Gotenberg がエラーを返したら、例外を投げる")
  void throwsOnError() {
    server.expect(requestTo("http://gotenberg:3000/forms/chromium/convert/url")).andRespond(withBadRequest());

    assertThatThrownBy(() -> new GotenbergPdfRenderer(builder, "http://gotenberg:3000").render(PAGE))
        .isInstanceOf(HttpClientErrorException.class);
  }

  @ParameterizedTest
  @ValueSource(strings = { "", "  " })
  @DisplayName("GOTENBERG_URL が未設定なら、起動を止める")
  void rejectsMissing(String value) {
    assertThatThrownBy(() -> new GotenbergPdfRenderer(value))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("環境変数 GOTENBERG_URL が設定されていません");
  }

  @ParameterizedTest
  @ValueSource(strings = { "gotenberg:3000", "ftp://gotenberg", "http://gotenberg:3000/?x=1" })
  @DisplayName("GOTENBERG_URL が http か https の URL として読めなければ、起動を止める")
  void rejectsInvalid(String value) {
    assertThatThrownBy(() -> new GotenbergPdfRenderer(value))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("GOTENBERG_URL は、http か https で始まる URL にしてください");
  }
}
