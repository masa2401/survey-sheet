package com.surveysheet.service.sheet;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import com.surveysheet.service.definition.Display;

/** シートの CSV のファイル名と中身。保存した文言つきの回答と、今の表示設定から作る */
public record SheetCsv(String fileName, String content) {

  // Excel が UTF-8 として読むように付ける
  private static final String BOM = "\uFEFF";

  private static final Pattern FORMULA_PREFIX = Pattern.compile("^[=+\\-@\\t\\r]");

  // csv.fileName のスキーマが断っている文字と同じ組
  private static final Pattern UNSAFE_FILE_NAME = Pattern.compile("[\\\\/:*?\"<>|\\p{Cc}]");

  private static final Pattern PLACEHOLDER = Pattern.compile("\\{(name|date)\\}");

  public static SheetCsv of(String userName, Answer answer, Display display, LocalDate date) {
    return new SheetCsv(fileName(display.csv().fileName(), userName, date), content(userName, answer, display));
  }

  private static String fileName(String template, String userName, LocalDate date) {
    String name = UNSAFE_FILE_NAME.matcher(userName).replaceAll("_");
    String replaced = PLACEHOLDER.matcher(template)
        .replaceAll(m -> Matcher.quoteReplacement(m.group(1).equals("name") ? name : date.toString()));
    return replaced + ".csv";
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
