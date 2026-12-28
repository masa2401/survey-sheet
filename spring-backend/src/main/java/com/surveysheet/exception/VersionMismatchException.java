package com.surveysheet.exception;

/** フロントが送信したバージョンが、現在の定義のバージョンと異なる（409） */
public class VersionMismatchException extends RuntimeException {
  public VersionMismatchException(String message) {
    super(message);
  }
}
