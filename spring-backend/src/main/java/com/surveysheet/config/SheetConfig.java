package com.surveysheet.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import lombok.Getter;

/** シートの設定（名前の文字数の上限と、期限の日数）。変更は再起動で反映する */
@Getter
@Component
public class SheetConfig {

  private final int userNameMaxLength;
  private final int expiryDays;

  public SheetConfig(
      @Value("${sheet.user-name-max-length:20}") String userNameMaxLength,
      @Value("${sheet.expiry-days:5}") String expiryDays) {
    this.userNameMaxLength = SettingParser.parseInteger("USER_NAME_MAX_LENGTH", userNameMaxLength, 1, 100);
    this.expiryDays = SettingParser.parseInteger("SHEET_EXPIRY_DAYS", expiryDays, 1, 365);
  }
}
