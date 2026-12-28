package com.surveysheet.exception;

import org.springframework.boot.diagnostics.AbstractFailureAnalyzer;
import org.springframework.boot.diagnostics.FailureAnalysis;

/** 管理者が修正する間違いのため、スタックトレースではなく、間違いの一覧と修正方法を表示する（META-INF/spring.factories で登録） */
public class StartupFailureAnalyzer extends AbstractFailureAnalyzer<StartupException> {

  @Override
  protected FailureAnalysis analyze(Throwable rootFailure, StartupException cause) {
    return new FailureAnalysis(cause.getMessage(), "設定や定義ファイルを修正してから、再起動してください。", cause);
  }
}
