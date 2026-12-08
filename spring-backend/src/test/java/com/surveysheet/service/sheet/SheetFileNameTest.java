package com.surveysheet.service.sheet;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class SheetFileNameTest {

  private static final LocalDate DATE = LocalDate.of(2026, 12, 4);

  @Test
  @DisplayName("名前と日付（YYYY-MM-DD）を差し込み、拡張子を付ける")
  void buildsFileName() {
    assertThat(SheetFileName.of("{name}様_シート_{date}", "山田", DATE, "pdf")).isEqualTo("山田様_シート_2026-12-04.pdf");
    assertThat(SheetFileName.of("{date}-{name}-{name}", "山田", DATE, "csv")).isEqualTo("2026-12-04-山田-山田.csv");
  }

  @Test
  @DisplayName("名前の中の、ファイル名に使えない文字と制御文字は _ に置き換える")
  void replacesUnsafeCharacters() {
    assertThat(SheetFileName.of("{name}", "a\\b/c:d*e?f\"g<h>i|j\nk\u007Fl", DATE, "csv"))
        .isEqualTo("a_b_c_d_e_f_g_h_i_j_k_l.csv");
  }

  @Test
  @DisplayName("名前に {date} や $ が含まれても、そのまま差し込む")
  void insertsNameLiterally() {
    assertThat(SheetFileName.of("{name}_{date}", "{date}$1", DATE, "csv")).isEqualTo("{date}$1_2026-12-04.csv");
  }
}
