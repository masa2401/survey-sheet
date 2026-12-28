package com.surveysheet.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import com.surveysheet.exception.StartupException;

class PdfConfigTest {

  @Test
  @DisplayName("同時リクエスト数をスレッド数（コア数と最大数の両方）に、キューの上限をキューの容量に設定する")
  void configuresExecutor() {
    ThreadPoolTaskExecutor executor = new PdfConfig().pdfExecutor(" 3 ", "0");

    assertThat(executor.getCorePoolSize()).isEqualTo(3);
    assertThat(executor.getMaxPoolSize()).isEqualTo(3);
    assertThat(executor.getQueueCapacity()).isZero();
  }

  @ParameterizedTest
  @ValueSource(strings = { "0", "7", "a", "" })
  @DisplayName("PDF_MAX_CONCURRENCY が 1〜6 の整数でない場合、起動を止める")
  void rejectsInvalidConcurrency(String value) {
    assertThatThrownBy(() -> new PdfConfig().pdfExecutor(value, "10"))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("PDF_MAX_CONCURRENCY は 1〜6 の整数にしてください");
  }

  @ParameterizedTest
  @ValueSource(strings = { "-1", "101", "1.5" })
  @DisplayName("PDF_MAX_QUEUE_SIZE が 0〜100 の整数でない場合、起動を止める")
  void rejectsInvalidQueueSize(String value) {
    assertThatThrownBy(() -> new PdfConfig().pdfExecutor("2", value))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("PDF_MAX_QUEUE_SIZE は 0〜100 の整数にしてください");
  }
}
