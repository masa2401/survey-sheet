package com.surveysheet.exception;

import lombok.Getter;

/** シートの期限が切れている（410）。画面に表示するため、現在の設定の期限の日数を持つ */
@Getter
public class SheetExpiredException extends RuntimeException {
  private final int expiryDays;

  public SheetExpiredException(String message, int expiryDays) {
    super(message);
    this.expiryDays = expiryDays;
  }
}
