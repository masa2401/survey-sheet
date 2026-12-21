package com.surveysheet.exception;

/** 入れ物の検証は通ったが、定義との照合や名前の規則に合わないリクエスト（400） */
public class InvalidRequestException extends RuntimeException {
  public InvalidRequestException(String message) {
    super(message);
  }
}
