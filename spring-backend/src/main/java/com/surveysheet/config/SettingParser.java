package com.surveysheet.config;

import com.surveysheet.exception.StartupException;

/** 管理者が .env に設定する値を整数に変換する。整数でない値や範囲外の値の場合は、起動を止める */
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
      // 範囲外の値と同じ例外を、この後で投げる
    }
    throw new StartupException(name + " は " + min + "〜" + max + " の整数にしてください（現在の値：" + value + "）。");
  }
}
