package com.surveysheet.exception;

import java.io.IOException;

/**
 * リクエストの本文が上限を超えた（413）。
 * 本文を読む途中で投げるため、入力のストリームの例外（IOException）にしている
 */
public class RequestTooLargeException extends IOException {
  public RequestTooLargeException(String message) {
    super(message);
  }
}
