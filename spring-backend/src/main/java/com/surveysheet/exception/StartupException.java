package com.surveysheet.exception;

/** 設定や定義ファイルの間違いにより、起動を止める場合に投げる。メッセージは StartupFailureAnalyzer が表示する */
public class StartupException extends RuntimeException {

  public StartupException(String message) {
    super(message);
  }

  public StartupException(String message, Throwable cause) {
    super(message, cause);
  }
}
