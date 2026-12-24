package com.surveysheet.service.definition;

/** config.json のアプリの設定。書かなかった項目は既定値にする */
public record AppConfig(int userNameMaxLength, int sheetExpiryDays) {

  static final int DEFAULT_USER_NAME_MAX_LENGTH = 20;
  static final int DEFAULT_SHEET_EXPIRY_DAYS = 5;
}
