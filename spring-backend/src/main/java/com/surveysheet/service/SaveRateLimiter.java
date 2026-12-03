package com.surveysheet.service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.surveysheet.exception.StartupException;
import com.surveysheet.exception.TooManyRequestsException;

/**
 * 新しいシートの作成を、IP ごとに数えて制限する。上限が 0 なら数えない。
 * バックエンドが1台で動く前提で、記録はメモリに持つ
 */
@Component
public class SaveRateLimiter {

  // Go 版の time.ParseDuration と同じく、単位の無い値は受け付けない
  private static final Pattern WINDOW = Pattern.compile("(\\d+)(s|m|h)");

  private final int maxSheets;
  private final Duration window;
  private final ConcurrentHashMap<String, Deque<Instant>> history = new ConcurrentHashMap<>();

  public SaveRateLimiter(
      @Value("${sheet.rate-limit.max-sheets:0}") String maxSheets,
      @Value("${sheet.rate-limit.window:10m}") String window) {
    this.maxSheets = parseMaxSheets(maxSheets);
    this.window = parseWindow(window);
  }

  /** 上限に達していれば TooManyRequestsException を投げる。そうでなければ今回の作成を記録する */
  public void checkAndRecord(String clientKey) {
    if (maxSheets == 0) {
      return;
    }
    Instant now = Instant.now();
    history.compute(clientKey, (key, existing) -> {
      Deque<Instant> timestamps = existing != null ? existing : new ArrayDeque<>();
      removeOutsideWindow(timestamps, now);

      if (timestamps.size() >= maxSheets) {
        long retryAfterSeconds = window.minus(Duration.between(timestamps.peekFirst(), now)).getSeconds();
        throw new TooManyRequestsException(
            "新しいシートの作成が上限に達しました。しばらく時間をおいてください。",
            Math.max(retryAfterSeconds, 1));
      }

      timestamps.addLast(now);
      return timestamps;
    });
  }

  /** 時間の幅を過ぎた記録を削除し、記録が空になったクライアントはキーごと取り除く */
  @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
  public void removeExpiredRecords() {
    removeExpiredRecordsAt(Instant.now());
  }

  // 基準時刻を受け取る版。テストから任意の時刻で呼べるようにしている
  void removeExpiredRecordsAt(Instant now) {
    // computeIfPresent はキー単位で排他されるため、同じクライアントの checkAndRecord と競合しない。
    // null を返すとそのキーが削除される
    history.keySet().forEach(clientKey -> history.computeIfPresent(clientKey, (key, timestamps) -> {
      removeOutsideWindow(timestamps, now);
      return timestamps.isEmpty() ? null : timestamps;
    }));
  }

  private void removeOutsideWindow(Deque<Instant> timestamps, Instant now) {
    while (!timestamps.isEmpty() && Duration.between(timestamps.peekFirst(), now).compareTo(window) > 0) {
      timestamps.pollFirst();
    }
  }

  private static int parseMaxSheets(String value) {
    try {
      int parsed = Integer.parseInt(value.trim());
      if (parsed >= 0) {
        return parsed;
      }
    } catch (NumberFormatException e) {
      // 下の例外にまとめる
    }
    throw new StartupException("RATE_LIMIT_MAX_SHEETS は 0 以上の整数にしてください。0 で回数制限を無効にします（今の値："
        + value + "）。");
  }

  private static Duration parseWindow(String value) {
    Matcher matcher = WINDOW.matcher(value.trim());
    try {
      if (matcher.matches()) {
        long amount = Long.parseLong(matcher.group(1));
        Duration parsed = switch (matcher.group(2)) {
          case "s" -> Duration.ofSeconds(amount);
          case "m" -> Duration.ofMinutes(amount);
          default -> Duration.ofHours(amount);
        };
        if (!parsed.isZero()) {
          return parsed;
        }
      }
    } catch (NumberFormatException | ArithmeticException e) {
      // 桁があふれる値も、下の例外にまとめる
    }
    throw new StartupException("RATE_LIMIT_WINDOW は「10m」「1h」のように、1 以上の整数と単位（s・m・h）で書いてください（今の値："
        + value + "）。");
  }
}
