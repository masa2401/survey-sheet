package com.surveysheet.exception;

/** シートはあるが、PDF がまだ無い（作成中・失敗・一度も頼んでいない。404） */
public class PdfNotReadyException extends RuntimeException {
  public PdfNotReadyException(String message) {
    super(message);
  }
}
