package com.surveysheet.config;

import com.surveysheet.exception.StartupException;

/** 管理者が .env に書く値を読む。読めない値か範囲の外なら、起動を止める */
final class SettingParser {

  private SettingParser() {
  }

  static int parseInteger(String name, String value, int min, int max) {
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
