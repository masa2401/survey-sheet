package com.surveysheet.exception;

/** 同じ冪等キーで、名前または文言つきの回答が保存済みのシートと異なる（422） */
public class IdempotencyKeyConflictException extends RuntimeException {
  public IdempotencyKeyConflictException(String message) {
    super(message);
  }
}
