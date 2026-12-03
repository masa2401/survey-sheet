package com.surveysheet.exception;

/** フロントが送った版が、今の定義の版と違う（409） */
public class VersionMismatchException extends RuntimeException {
  public VersionMismatchException(String message) {
    super(message);
  }
}
