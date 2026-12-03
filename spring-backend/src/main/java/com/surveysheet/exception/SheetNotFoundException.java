package com.surveysheet.exception;

/** 指定した ID のシートが無い（404） */
public class SheetNotFoundException extends RuntimeException {
  public SheetNotFoundException(String message) {
    super(message);
  }
}
