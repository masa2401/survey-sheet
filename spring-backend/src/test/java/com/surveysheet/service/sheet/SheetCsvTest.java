package com.surveysheet.service.sheet;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.surveysheet.service.definition.Display;

class SheetCsvTest {

  private static final LocalDate DATE = LocalDate.of(2026, 12, 4);

  // 既定値と異なる値にして、表示設定の値を使っていることを検証する
  private static final Display DISPLAY = new Display("アンケート", null, "{name}様_シート_{date}",
      new Display.Scale("習熟度", List.of("段階1", "段階2", "段階3", "段階4", "段階5")),
      Map.of(), new Display.Top(null, null), new Display.Result("{name}のアンケート"), new Display.Csv("スキル"));

  private static final Answer ANSWER = new Answer(List.of(
      new Answer.Group("common", "共通", List.of(
          new Answer.Question(1, "ツール", List.of(new Answer.Item(1, "Slack", 4), new Answer.Item(2, "Teams", 2))),
          new Answer.Question(2, "言語", List.of(new Answer.Item(1, "Java", 5))))),
      new Answer.Group("eng", "エンジニア", List.of(
          new Answer.Question(1, "経験", List.of(new Answer.Item(1, "Vue", 1)))))));

  private static Answer answerWithItem(String label) {
    return new Answer(List.of(new Answer.Group("common", "共通", List.of(
        new Answer.Question(1, "ツール", List.of(new Answer.Item(1, label, 3)))))));
  }

  private static List<String> lines(SheetCsv csv) {
    return List.of(csv.content().replaceFirst("^\uFEFF", "").split("\r\n", -1));
  }

  @Test
  @DisplayName("名前・尺度の説明・回答の表を、BOM 付きで CRLF の行に並べる。同じグループと設問の2行目からは空欄にする")
  void writesContent() {
    SheetCsv csv = SheetCsv.of("山田", ANSWER, DISPLAY, DATE);

    assertThat(csv.content()).isEqualTo("\uFEFF" + String.join("\r\n",
        "\"名前\",\"山田\"",
        "",
        "\"習熟度の説明\"",
        "\"★☆☆☆☆\",\"段階1\"",
        "\"★★☆☆☆\",\"段階2\"",
        "\"★★★☆☆\",\"段階3\"",
        "\"★★★★☆\",\"段階4\"",
        "\"★★★★★\",\"段階5\"",
        "",
        "\"カテゴリ\",\"質問項目\",\"スキル\",\"習熟度\"",
        "\"共通\",\"ツール\",\"Slack\",\"★★★★☆\"",
        "\"\",\"\",\"Teams\",\"★★☆☆☆\"",
        "\"\",\"言語\",\"Java\",\"★★★★★\"",
        "\"エンジニア\",\"経験\",\"Vue\",\"★☆☆☆☆\""));
  }

  @Test
  @DisplayName("式として解釈される先頭の文字（= + - @ タブ CR）には ' を付ける")
  void escapesFormulaPrefix() {
    SheetCsv csv = SheetCsv.of("=SUM(A1)", answerWithItem("@cmd"), DISPLAY, DATE);

    assertThat(lines(csv).get(0)).isEqualTo("\"名前\",\"'=SUM(A1)\"");
    assertThat(lines(csv).getLast()).isEqualTo("\"共通\",\"ツール\",\"'@cmd\",\"★★★☆☆\"");
    for (String value : List.of("+1", "-1", "\tx", "\rx")) {
      assertThat(lines(SheetCsv.of("山田", answerWithItem(value), DISPLAY, DATE)).getLast())
          .startsWith("\"共通\",\"ツール\",\"'" + value);
    }
  }

  @Test
  @DisplayName("値に含まれる \" は、2つ重ねてエスケープする")
  void escapesQuotes() {
    SheetCsv csv = SheetCsv.of("山田", answerWithItem("\"引用\""), DISPLAY, DATE);

    assertThat(lines(csv).getLast()).isEqualTo("\"共通\",\"ツール\",\"\"\"引用\"\"\",\"★★★☆☆\"");
  }

  @Test
  @DisplayName("ファイル名は、表示設定の fileName から作り、.csv を付ける")
  void buildsFileName() {
    assertThat(SheetCsv.of("山田", ANSWER, DISPLAY, DATE).fileName()).isEqualTo("山田様_シート_2026-12-04.csv");
  }

  @Test
  @DisplayName("名前に含まれる、ファイル名に使えない文字は、ファイル名の中だけで置き換え、CSV の内容では置き換えない")
  void keepsUnsafeCharactersInContent() {
    String name = "a/b\"c";

    SheetCsv csv = SheetCsv.of(name, ANSWER, DISPLAY, DATE);

    assertThat(csv.fileName()).isEqualTo("a_b_c様_シート_2026-12-04.csv");
    assertThat(lines(csv).get(0)).isEqualTo("\"名前\",\"a/b\"\"c\"");
  }
}
