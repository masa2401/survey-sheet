package com.surveysheet.service.sheet;

import java.time.LocalDate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** CSV と PDF のファイル名を、表示設定の fileName から組み立てる */
public final class SheetFileName {

  // fileName のスキーマで禁止している文字と揃える
  private static final Pattern UNSAFE = Pattern.compile("[\\\\/:*?\"<>|\\p{Cc}]");

  private static final Pattern PLACEHOLDER = Pattern.compile("\\{(name|date)\\}");

  private SheetFileName() {
  }

  public static String of(String template, String userName, LocalDate date, String extension) {
    String name = UNSAFE.matcher(userName).replaceAll("_");
    String replaced = PLACEHOLDER.matcher(template)
        .replaceAll(m -> Matcher.quoteReplacement(m.group(1).equals("name") ? name : date.toString()));
    return replaced + "." + extension;
  }
}
