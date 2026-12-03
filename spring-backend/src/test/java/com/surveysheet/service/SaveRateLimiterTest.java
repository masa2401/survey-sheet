package com.surveysheet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.test.util.ReflectionTestUtils;

import com.surveysheet.exception.StartupException;
import com.surveysheet.exception.TooManyRequestsException;

class SaveRateLimiterTest {

  private final SaveRateLimiter limiter = new SaveRateLimiter("2", "1s");

  @Test
  @DisplayName("上限回数以内であれば例外は発生しない")
  void withinLimit_doesNotThrow() {
    assertThatCode(() -> {
      limiter.checkAndRecord("1.2.3.4");
      limiter.checkAndRecord("1.2.3.4");
    }).doesNotThrowAnyException();
  }

  @Test
  @DisplayName("上限回数を超えるとTooManyRequestsExceptionがスローされる")
  void exceedsLimit_throwsTooManyRequests() {
    limiter.checkAndRecord("1.2.3.4");
    limiter.checkAndRecord("1.2.3.4");

    assertThatThrownBy(() -> limiter.checkAndRecord("1.2.3.4"))
        .isInstanceOf(TooManyRequestsException.class);
  }

  @Test
  @DisplayName("クライアント（IP）が異なれば互いにカウントは影響しない")
  void differentClients_areCountedIndependently() {
    limiter.checkAndRecord("1.1.1.1");
    limiter.checkAndRecord("1.1.1.1");

    assertThatCode(() -> limiter.checkAndRecord("2.2.2.2")).doesNotThrowAnyException();
  }

  @Test
  @DisplayName("ウィンドウ経過後は再度リクエストできる")
  void afterWindowElapses_allowsRequestsAgain() throws InterruptedException {
    limiter.checkAndRecord("1.2.3.4");
    limiter.checkAndRecord("1.2.3.4");

    Thread.sleep(1100);

    assertThatCode(() -> limiter.checkAndRecord("1.2.3.4")).doesNotThrowAnyException();
  }

  @Test
  @DisplayName("スロットリングされたリクエストはカウントに加算されない")
  void throttledRequest_isNotRecorded() {
    limiter.checkAndRecord("1.2.3.4");
    limiter.checkAndRecord("1.2.3.4");

    assertThatThrownBy(() -> limiter.checkAndRecord("1.2.3.4"))
        .isInstanceOf(TooManyRequestsException.class);
    // 3回目（スロットリングされた分）がカウントされていれば、ここでも例外になるはず
    assertThatThrownBy(() -> limiter.checkAndRecord("1.2.3.4"))
        .isInstanceOf(TooManyRequestsException.class);
  }

  @Test
  @DisplayName("上限が 0 なら数えず、記録も持たない")
  void zeroDisablesLimit() {
    SaveRateLimiter disabled = new SaveRateLimiter("0", "10m");

    assertThatCode(() -> {
      for (int i = 0; i < 100; i++) {
        disabled.checkAndRecord("1.2.3.4");
      }
    }).doesNotThrowAnyException();
    assertThat(history(disabled)).isEmpty();
  }

  @Test
  @DisplayName("定期削除：ウィンドウを過ぎた記録はクライアントごと削除される")
  void removeExpiredRecords_removesClientsOutsideWindow() {
    limiter.checkAndRecord("1.2.3.4");

    // ウィンドウ（1秒）より後の時刻を基準に削除する
    limiter.removeExpiredRecordsAt(Instant.now().plusSeconds(2));

    assertThat(history(limiter)).doesNotContainKey("1.2.3.4");
  }

  @Test
  @DisplayName("定期削除：ウィンドウ内の記録は削除されない")
  void removeExpiredRecords_keepsClientsWithinWindow() {
    limiter.checkAndRecord("1.2.3.4");

    limiter.removeExpiredRecordsAt(Instant.now());

    assertThat(history(limiter)).containsKey("1.2.3.4");
  }

  @ParameterizedTest
  @ValueSource(strings = { "-1", "abc", "" })
  @DisplayName("上限が 0 以上の整数でなければ、起動を止める")
  void rejectsInvalidMaxSheets(String value) {
    assertThatThrownBy(() -> new SaveRateLimiter(value, "10m"))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("RATE_LIMIT_MAX_SHEETS は 0 以上の整数にしてください");
  }

  @ParameterizedTest
  @ValueSource(strings = { "30s", "10m", "1h" })
  @DisplayName("時間の幅は、整数と単位（s・m・h）で書いた値を受け付ける")
  void acceptsWindow(String value) {
    assertThatCode(() -> new SaveRateLimiter("1", value)).doesNotThrowAnyException();
  }

  @ParameterizedTest
  @ValueSource(strings = { "600", "0m", "10d", "1h30m", "abc", "", "99999999999999999999h" })
  @DisplayName("時間の幅が、単位の無い値・0・読めない値なら、起動を止める")
  void rejectsInvalidWindow(String value) {
    assertThatThrownBy(() -> new SaveRateLimiter("1", value))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("RATE_LIMIT_WINDOW は「10m」「1h」のように");
  }

  @SuppressWarnings("unchecked")
  private static Map<String, ?> history(SaveRateLimiter target) {
    return (Map<String, ?>) ReflectionTestUtils.getField(target, "history");
  }
}
