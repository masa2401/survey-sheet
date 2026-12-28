package com.surveysheet.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.surveysheet.exception.StartupException;

class SheetConfigTest {

  @ParameterizedTest
  @CsvSource({ "1, 1", "100, 365" })
  @DisplayName("範囲の下限と上限の値を設定できる")
  void acceptsBoundaries(int userNameMaxLength, int expiryDays) {
    SheetConfig config = new SheetConfig(String.valueOf(userNameMaxLength), String.valueOf(expiryDays));

    assertThat(config.getUserNameMaxLength()).isEqualTo(userNameMaxLength);
    assertThat(config.getExpiryDays()).isEqualTo(expiryDays);
  }

  @ParameterizedTest
  @ValueSource(strings = { "0", "101", "a", "" })
  @DisplayName("USER_NAME_MAX_LENGTH が 1〜100 の整数でない場合、起動を止める")
  void rejectsInvalidUserNameMaxLength(String value) {
    assertThatThrownBy(() -> new SheetConfig(value, "5"))
        .isInstanceOf(StartupException.class)
        .hasMessage("USER_NAME_MAX_LENGTH は 1〜100 の整数にしてください（現在の値：" + value + "）。");
  }

  @ParameterizedTest
  @ValueSource(strings = { "0", "366", "1.5" })
  @DisplayName("SHEET_EXPIRY_DAYS が 1〜365 の整数でない場合、起動を止める")
  void rejectsInvalidExpiryDays(String value) {
    assertThatThrownBy(() -> new SheetConfig("20", value))
        .isInstanceOf(StartupException.class)
        .hasMessage("SHEET_EXPIRY_DAYS は 1〜365 の整数にしてください（現在の値：" + value + "）。");
  }
}
