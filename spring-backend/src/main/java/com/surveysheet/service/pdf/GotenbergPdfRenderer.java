package com.surveysheet.service.pdf;

import java.net.URI;
import java.net.URISyntaxException;
import java.net.http.HttpClient;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import com.surveysheet.exception.StartupException;

/** Gotenberg に、結果ページの URL を PDF に変換するようリクエストする */
@Component
public class GotenbergPdfRenderer implements PdfRenderer {

  private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(5);

  // Gotenberg のタイムアウト（--api-timeout、既定 30 秒）より長くし、Gotenberg が返す 503 を受け取れるようにする
  private static final Duration READ_TIMEOUT = Duration.ofSeconds(40);

  // 結果ページが付与する data-pdf-ready・data-pdf-error を待つ。この式が例外を投げると、Gotenberg は 400 を返す
  static final String WAIT_FOR_EXPRESSION = """
      (async () => {
        if (document.querySelector('[data-pdf-error]')) throw new Error('pdf-error');
        if (!document.querySelector('[data-pdf-ready]')) return false;
        await document.fonts.ready;
        return true;
      })()""";

  private final RestClient client;

  @Autowired
  public GotenbergPdfRenderer(@Value("${app.gotenberg-url:}") String gotenbergUrl) {
    this(RestClient.builder().requestFactory(requestFactory()), gotenbergUrl);
  }

  GotenbergPdfRenderer(RestClient.Builder builder, String gotenbergUrl) {
    this.client = builder.baseUrl(parse(gotenbergUrl)).build();
  }

  @Override
  public byte[] render(String pageUrl) {
    MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
    form.add("url", pageUrl);
    form.add("waitForExpression", WAIT_FOR_EXPRESSION);
    form.add("paperSize", "A4");
    form.add("marginTop", "15mm");
    form.add("marginBottom", "15mm");
    form.add("marginLeft", "10mm");
    form.add("marginRight", "10mm");
    form.add("emulatedMediaType", "print");
    form.add("emulatedMediaFeatures", "{\"prefers-color-scheme\":\"light\"}");

    return client.post()
        .uri("/forms/chromium/convert/url")
        .contentType(MediaType.MULTIPART_FORM_DATA)
        .body(form)
        .retrieve()
        .body(byte[].class);
  }

  private static JdkClientHttpRequestFactory requestFactory() {
    JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
        HttpClient.newBuilder().connectTimeout(CONNECT_TIMEOUT).build());
    factory.setReadTimeout(READ_TIMEOUT);
    return factory;
  }

  private static String parse(String value) {
    if (value.isBlank()) {
      throw new StartupException("環境変数 GOTENBERG_URL が設定されていません。Gotenberg の URL（例：http://gotenberg:3000）を指定してください。");
    }
    String trimmed = value.trim();
    try {
      URI uri = new URI(trimmed);
      boolean http = "http".equals(uri.getScheme()) || "https".equals(uri.getScheme());
      if (http && uri.getHost() != null && uri.getQuery() == null && uri.getFragment() == null) {
        return trimmed.replaceAll("/+$", "");
      }
    } catch (URISyntaxException e) {
      // http・https 以外の URL と同じ例外を、この後で投げる
    }
    throw new StartupException("GOTENBERG_URL は、http か https で始まる URL にしてください（現在の値：" + value + "）。");
  }
}
