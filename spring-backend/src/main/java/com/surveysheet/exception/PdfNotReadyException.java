package com.surveysheet.exception;

/** シートは存在するが、PDF がまだ無い（生成中・失敗・未リクエスト。404） */
public class PdfNotReadyException extends RuntimeException {
  public PdfNotReadyException(String message) {
    super(message);
  }
}
