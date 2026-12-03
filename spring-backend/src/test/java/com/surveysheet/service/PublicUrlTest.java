package com.surveysheet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.surveysheet.exception.StartupException;

class PublicUrlTest {

  private static final UUID ID = UUID.fromString("0b6f3c1e-8a52-4d0e-9c1a-2f4b7d9e6a31");

  @Test
  @DisplayName("共有 URL を組み立てる。末尾の / は取り除く")
  void buildsShareUrl() {
    assertThat(new PublicUrl("https://survey.example.com/").share(ID))
        .isEqualTo("https://survey.example.com/#/result?id=" + ID);
  }

  @Test
  @DisplayName("パスの付いた URL にも置ける")
  void keepsPath() {
    assertThat(new PublicUrl("http://localhost:5173/survey").share(ID))
        .isEqualTo("http://localhost:5173/survey/#/result?id=" + ID);
  }

  @ParameterizedTest
  @ValueSource(strings = { "", "  " })
  @DisplayName("未設定なら、起動を止める")
  void rejectsMissing(String value) {
    assertThatThrownBy(() -> new PublicUrl(value))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("環境変数 PUBLIC_URL が設定されていません");
  }

  @ParameterizedTest
  @ValueSource(strings = { "survey.example.com", "ftp://survey.example.com", "https://", "https://a.com/?x=1",
      "https://a.com/#/top", "https://a b.com" })
  @DisplayName("http か https の URL として読めなければ、起動を止める")
  void rejectsInvalid(String value) {
    assertThatThrownBy(() -> new PublicUrl(value))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("PUBLIC_URL は、http か https で始まる URL にしてください");
  }
}
