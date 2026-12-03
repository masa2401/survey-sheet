package com.surveysheet.exception;

/** 同じ冪等キーで、名前か文言つきの回答が、保存したシートと違う（422） */
public class IdempotencyKeyConflictException extends RuntimeException {
  public IdempotencyKeyConflictException(String message) {
    super(message);
  }
}
