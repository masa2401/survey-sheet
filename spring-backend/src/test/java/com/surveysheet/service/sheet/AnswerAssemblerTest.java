package com.surveysheet.service.sheet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.surveysheet.dto.request.GroupRequest;
import com.surveysheet.exception.InvalidRequestException;
import com.surveysheet.service.definition.Definition;

class AnswerAssemblerTest {

  // 全員が回答するグループ1件（設問2つ）・選べるグループ2件
  private static final Definition.Survey SURVEY = new Definition.Survey(List.of(
      new Definition.Group("common", "共通", false, null, List.of(
          new Definition.Question(1, "ツール", "案内", List.of(
              new Definition.Item(1, "Slack"), new Definition.Item(2, "Teams"))),
          new Definition.Question(2, "言語", "案内", List.of(new Definition.Item(1, "Java"))))),
      new Definition.Group("eng", "エンジニア", true, null, List.of(
          new Definition.Question(1, "経験", "案内", List.of(new Definition.Item(1, "Vue"))))),
      new Definition.Group("des", "デザイナー", true, null, List.of(
          new Definition.Question(1, "経験", "案内", List.of(new Definition.Item(1, "Figma")))))));

  private static GroupRequest group(String id, GroupRequest.Question... questions) {
    return new GroupRequest(id, List.of(questions));
  }

  private static GroupRequest.Question question(int id, GroupRequest.Item... items) {
    return new GroupRequest.Question(id, List.of(items));
  }

  private static GroupRequest.Item item(int id, int value) {
    return new GroupRequest.Item(id, value);
  }

  @Test
  @DisplayName("定義と照合して文言を付け、リクエストの順に関係なく定義の順に並べる")
  void assemblesInDefinitionOrder() {
    Answer answer = AnswerAssembler.assemble(SURVEY, List.of(
        group("eng", question(1, item(1, 5))),
        group("common", question(2, item(1, 3)), question(1, item(2, 4), item(1, 1)))));

    assertThat(answer).isEqualTo(new Answer(List.of(
        new Answer.Group("common", "共通", List.of(
            new Answer.Question(1, "ツール", List.of(new Answer.Item(1, "Slack", 1), new Answer.Item(2, "Teams", 4))),
            new Answer.Question(2, "言語", List.of(new Answer.Item(1, "Java", 3))))),
        new Answer.Group("eng", "エンジニア", List.of(
            new Answer.Question(1, "経験", List.of(new Answer.Item(1, "Vue", 5))))))));
  }

  @Test
  @DisplayName("項目の無いグループと設問は、拒否せずに無視する")
  void skipsEmptyGroupsAndQuestions() {
    Answer answer = AnswerAssembler.assemble(SURVEY, List.of(
        group("common", question(1, item(1, 2)), question(2)),
        group("eng")));

    assertThat(answer).isEqualTo(new Answer(List.of(
        new Answer.Group("common", "共通", List.of(
            new Answer.Question(1, "ツール", List.of(new Answer.Item(1, "Slack", 2))))))));
  }

  @Test
  @DisplayName("項目の無いグループと設問を除いて項目が1つも残らない場合、拒否する")
  void rejectsWithoutItems() {
    assertThatThrownBy(() -> AnswerAssembler.assemble(SURVEY, List.of(group("common", question(1)), group("eng"))))
        .isInstanceOf(InvalidRequestException.class)
        .hasMessage("回答した項目がありません。");
  }

  @Test
  @DisplayName("定義に無いグループを拒否する")
  void rejectsUnknownGroup() {
    assertThatThrownBy(() -> AnswerAssembler.assemble(SURVEY, List.of(group("pm", question(1, item(1, 3))))))
        .isInstanceOf(InvalidRequestException.class)
        .hasMessage("グループが定義にありません（pm）。");
  }

  @Test
  @DisplayName("定義に無い設問の番号を拒否する（項目が無い場合も拒否する）")
  void rejectsUnknownQuestion() {
    assertThatThrownBy(() -> AnswerAssembler.assemble(SURVEY, List.of(
        group("common", question(1, item(1, 3)), question(3)))))
        .isInstanceOf(InvalidRequestException.class)
        .hasMessage("グループ common の設問の番号が定義にありません（3）。");
  }

  @Test
  @DisplayName("定義に無い項目の番号を拒否する")
  void rejectsUnknownItem() {
    assertThatThrownBy(() -> AnswerAssembler.assemble(SURVEY, List.of(group("common", question(1, item(0, 3))))))
        .isInstanceOf(InvalidRequestException.class)
        .hasMessage("グループ common の設問 1 の項目の番号が定義にありません（0）。");
  }

  @Test
  @DisplayName("同じグループの重複を拒否する")
  void rejectsDuplicateGroup() {
    assertThatThrownBy(() -> AnswerAssembler.assemble(SURVEY, List.of(
        group("eng", question(1, item(1, 3))), group("eng"))))
        .isInstanceOf(InvalidRequestException.class)
        .hasMessage("グループが重複しています（eng）。");
  }

  @Test
  @DisplayName("同じ設問の重複を拒否する")
  void rejectsDuplicateQuestion() {
    assertThatThrownBy(() -> AnswerAssembler.assemble(SURVEY, List.of(
        group("common", question(1, item(1, 3)), question(1, item(2, 3))))))
        .isInstanceOf(InvalidRequestException.class)
        .hasMessage("グループ common の設問が重複しています（1）。");
  }

  @Test
  @DisplayName("同じ項目の重複を拒否する")
  void rejectsDuplicateItem() {
    assertThatThrownBy(() -> AnswerAssembler.assemble(SURVEY, List.of(
        group("common", question(1, item(1, 3), item(1, 4))))))
        .isInstanceOf(InvalidRequestException.class)
        .hasMessage("グループ common の設問 1 の項目が重複しています（1）。");
  }
}
