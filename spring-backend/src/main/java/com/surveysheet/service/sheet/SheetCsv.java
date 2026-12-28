package com.surveysheet.service.sheet;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import com.surveysheet.service.definition.Display;

/** シートの CSV のファイル名と内容。保存した文言つきの回答と、現在の表示設定から作る */
public record SheetCsv(String fileName, String content) {

  // Excel に UTF-8 として認識させるために付ける
  private static final String BOM = "\uFEFF";

  private static final Pattern FORMULA_PREFIX = Pattern.compile("^[=+\\-@\\t\\r]");

  public static SheetCsv of(String userName, Answer answer, Display display, LocalDate date) {
    return new SheetCsv(SheetFileName.of(display.fileName(), userName, date, "csv"),
        content(userName, answer, display));
  }

  private static String content(String userName, Answer answer, Display display) {
    List<String> levels = display.scale().levels();
    List<List<String>> rows = new ArrayList<>();
    rows.add(List.of("名前", userName));
    rows.add(List.of());
    rows.add(List.of(display.scale().name() + "の説明"));
    for (int value = 1; value <= levels.size(); value++) {
      rows.add(List.of(stars(value, levels.size()), levels.get(value - 1)));
    }
    rows.add(List.of());
    rows.add(List.of("カテゴリ", "質問項目", display.csv().itemHeading(), display.scale().name()));

    for (Answer.Group group : answer.groups()) {
      boolean firstInGroup = true;
      for (Answer.Question question : group.questions()) {
        boolean firstInQuestion = true;
        for (Answer.Item item : question.items()) {
          rows.add(List.of(
              firstInGroup ? group.label() : "",
              firstInQuestion ? question.title() : "",
              item.label(),
              stars(item.value(), levels.size())));
          firstInGroup = false;
          firstInQuestion = false;
        }
      }
    }
    return BOM + rows.stream().map(SheetCsv::line).collect(Collectors.joining("\r\n"));
  }

  private static String stars(int value, int count) {
    return "★".repeat(value) + "☆".repeat(count - value);
  }

  private static String line(List<String> cells) {
    return cells.stream().map(SheetCsv::cell).collect(Collectors.joining(","));
  }

  private static String cell(String value) {
    String escaped = FORMULA_PREFIX.matcher(value).find() ? "'" + value : value;
    return "\"" + escaped.replace("\"", "\"\"") + "\"";
  }
}
