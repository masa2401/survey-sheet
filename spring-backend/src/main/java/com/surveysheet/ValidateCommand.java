package com.surveysheet;

import java.io.PrintStream;
import java.util.ArrayList;
import java.util.List;

import com.surveysheet.exception.StartupException;
import com.surveysheet.service.definition.AppConfigLoader;
import com.surveysheet.service.definition.Definition;
import com.surveysheet.service.definition.DefinitionLoader;

/**
 * 検証コマンド（docker compose run --rm validate）。Spring を起動せず、起動時と同じ処理で定義ファイルと config.json を確かめる。
 * 両方に間違いがあれば、両方の一覧を出す
 */
final class ValidateCommand {

  static final String NAME = "validate";

  private ValidateCommand() {
  }

  /** 終了コードを返す。間違いが無ければ 0、あれば 1 */
  static int run(String surveyDir, String configFile, PrintStream out, PrintStream err) {
    List<String> reports = new ArrayList<>();
    Definition definition = null;
    try {
      definition = new DefinitionLoader().loadFrom(surveyDir);
    } catch (StartupException e) {
      reports.add(e.getMessage());
    }
    try {
      new AppConfigLoader().loadFrom(configFile);
    } catch (StartupException e) {
      reports.add(e.getMessage());
    }

    if (!reports.isEmpty()) {
      err.println(String.join("\n\n", reports));
      return 1;
    }
    out.println("定義ファイル（" + definition.display().appName() + "）と設定ファイルに、間違いはありません。");
    return 0;
  }
}
