package com.surveysheet.exception;

import java.io.IOException;

/**
 * リクエストの本文が上限を超えた（413）。
 * 本文の読み込み中に投げるため、入力ストリームの例外（IOException）を継承している
 */
public class RequestTooLargeException extends IOException {
  public RequestTooLargeException(String message) {
    super(message);
  }
}
