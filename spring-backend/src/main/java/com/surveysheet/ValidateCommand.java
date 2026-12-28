package com.surveysheet;

import java.io.PrintStream;

import com.surveysheet.exception.StartupException;
import com.surveysheet.service.definition.Definition;
import com.surveysheet.service.definition.DefinitionLoader;

/**
 * 検証コマンド（docker compose run --rm validate）。Spring を起動せず、起動時と同じ処理で定義ファイルを検証する
 */
final class ValidateCommand {

  static final String NAME = "validate";

  private ValidateCommand() {
  }

  /** 終了コードを返す。間違いが無い場合は 0、ある場合は 1 */
  static int run(String surveyDir, PrintStream out, PrintStream err) {
    try {
      Definition definition = new DefinitionLoader().loadFrom(surveyDir);
      out.println("定義ファイル（" + definition.display().appName() + "）に、問題はありません。");
      return 0;
    } catch (StartupException e) {
      err.println(e.getMessage());
      return 1;
    }
  }
}
