package com.surveysheet.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

@Configuration
public class PdfConfig {

  // Gotenberg（Chromium）が同時に処理できる数の上限
  static final int MAX_CONCURRENCY_LIMIT = 6;
  static final int MAX_QUEUE_SIZE_LIMIT = 100;

  /** Gotenberg への同時リクエスト数と同じ数のスレッドを用意し、超えた分はキューに入れる。キューも満杯の場合は拒否する */
  @Bean
  ThreadPoolTaskExecutor pdfExecutor(
      @Value("${pdf.max-concurrency:2}") String maxConcurrency,
      @Value("${pdf.max-queue-size:10}") String maxQueueSize) {
    int concurrency = SettingParser.parseInteger("PDF_MAX_CONCURRENCY", maxConcurrency, 1, MAX_CONCURRENCY_LIMIT);
    ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
    // スレッドが最大数まで増えるのはキューが満杯になった後なので、コア数と同じ値にする
    executor.setCorePoolSize(concurrency);
    executor.setMaxPoolSize(concurrency);
    executor.setQueueCapacity(SettingParser.parseInteger("PDF_MAX_QUEUE_SIZE", maxQueueSize, 0, MAX_QUEUE_SIZE_LIMIT));
    executor.setThreadNamePrefix("pdf-");
    return executor;
  }
}
