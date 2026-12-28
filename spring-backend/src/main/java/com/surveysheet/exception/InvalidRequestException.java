package com.surveysheet.exception;

/** リクエストの形式の検証は通過したが、定義と一致しない、または名前の規則に違反するリクエスト（400） */
public class InvalidRequestException extends RuntimeException {
  public InvalidRequestException(String message) {
    super(message);
  }
}
