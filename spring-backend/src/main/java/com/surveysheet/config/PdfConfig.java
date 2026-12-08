package com.surveysheet.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import com.surveysheet.exception.StartupException;

@Configuration
public class PdfConfig {

  // Gotenberg（Chromium）が同時に動かせる数の上限
  static final int MAX_CONCURRENCY_LIMIT = 6;
  static final int MAX_QUEUE_SIZE_LIMIT = 100;

  /** Gotenberg に同時に頼む数だけスレッドを持ち、あふれた依頼は待ち行列に入れる。待ち行列も満杯なら断る */
  @Bean
  ThreadPoolTaskExecutor pdfExecutor(
      @Value("${pdf.max-concurrency:2}") String maxConcurrency,
      @Value("${pdf.max-queue-size:10}") String maxQueueSize) {
    int concurrency = parse("PDF_MAX_CONCURRENCY", maxConcurrency, 1, MAX_CONCURRENCY_LIMIT);
    ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
    // 最大数までスレッドが増えるのは待ち行列が満杯になってからなので、コア数と同じにする
    executor.setCorePoolSize(concurrency);
    executor.setMaxPoolSize(concurrency);
    executor.setQueueCapacity(parse("PDF_MAX_QUEUE_SIZE", maxQueueSize, 0, MAX_QUEUE_SIZE_LIMIT));
    executor.setThreadNamePrefix("pdf-");
    return executor;
  }

  static int parse(String name, String value, int min, int max) {
    try {
      int parsed = Integer.parseInt(value.trim());
      if (parsed >= min && parsed <= max) {
        return parsed;
      }
    } catch (NumberFormatException e) {
      // 下の例外にまとめる
    }
    throw new StartupException(name + " は " + min + "〜" + max + " の整数にしてください（今の値：" + value + "）。");
  }
}
