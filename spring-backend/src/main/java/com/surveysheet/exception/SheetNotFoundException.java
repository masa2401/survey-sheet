package com.surveysheet.exception;

/** 指定した ID のシートが存在しない（404） */
public class SheetNotFoundException extends RuntimeException {
  public SheetNotFoundException(String message) {
    super(message);
  }
}
