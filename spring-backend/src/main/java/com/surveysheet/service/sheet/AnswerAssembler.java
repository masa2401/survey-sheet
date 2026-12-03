package com.surveysheet.service.sheet;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

import com.surveysheet.dto.request.GroupRequest;
import com.surveysheet.exception.InvalidRequestException;
import com.surveysheet.service.definition.Definition;

/** 回答の番号と値を定義と照合し、文言つきの回答を作る */
public final class AnswerAssembler {

  private AnswerAssembler() {
  }

  public static Answer assemble(Definition.Survey survey, List<GroupRequest> requests) {
    Map<String, GroupRequest> byId = indexById(requests, GroupRequest::id, "グループ");
    List<String> knownIds = survey.groups().stream().map(Definition.Group::id).toList();
    for (String id : byId.keySet()) {
      if (!knownIds.contains(id)) {
        throw new InvalidRequestException("グループが定義にありません（" + id + "）。");
      }
    }

    List<Answer.Group> groups = new ArrayList<>();
    for (Definition.Group group : survey.groups()) {
      GroupRequest request = byId.get(group.id());
      if (request == null) {
        continue;
      }
      List<Answer.Question> questions = questions(group, request.questions());
      if (!questions.isEmpty()) {
        groups.add(new Answer.Group(group.id(), group.label(), questions));
      }
    }
    if (groups.isEmpty()) {
      throw new InvalidRequestException("回答した項目がありません。");
    }
    return new Answer(List.copyOf(groups));
  }

  private static List<Answer.Question> questions(Definition.Group group, List<GroupRequest.Question> requests) {
    String place = "グループ " + group.id();
    Map<Integer, GroupRequest.Question> byId = indexById(requests, GroupRequest.Question::id, place + " の設問");
    checkKnown(byId, group.questions().size(), place + " の設問");

    List<Answer.Question> questions = new ArrayList<>();
    for (Definition.Question question : group.questions()) {
      GroupRequest.Question request = byId.get(question.id());
      if (request == null) {
        continue;
      }
      List<Answer.Item> items = items(question, request.items(), place + " の設問 " + question.id());
      if (!items.isEmpty()) {
        questions.add(new Answer.Question(question.id(), question.title(), items));
      }
    }
    return List.copyOf(questions);
  }

  private static List<Answer.Item> items(Definition.Question question, List<GroupRequest.Item> requests,
      String place) {
    Map<Integer, GroupRequest.Item> byId = indexById(requests, GroupRequest.Item::id, place + " の項目");
    checkKnown(byId, question.items().size(), place + " の項目");

    List<Answer.Item> items = new ArrayList<>();
    for (Definition.Item item : question.items()) {
      GroupRequest.Item request = byId.get(item.id());
      if (request != null) {
        items.add(new Answer.Item(item.id(), item.label(), request.value()));
      }
    }
    return List.copyOf(items);
  }

  private static <K, T> Map<K, T> indexById(List<T> requests, Function<T, K> id, String what) {
    Map<K, T> byId = new LinkedHashMap<>();
    for (T request : requests) {
      if (byId.putIfAbsent(id.apply(request), request) != null) {
        throw new InvalidRequestException(what + "が重複しています（" + id.apply(request) + "）。");
      }
    }
    return byId;
  }

  // 設問と項目の番号は、親の中で1から振っている
  private static void checkKnown(Map<Integer, ?> byId, int count, String what) {
    for (int id : byId.keySet()) {
      if (id < 1 || id > count) {
        throw new InvalidRequestException(what + "の番号が定義にありません（" + id + "）。");
      }
    }
  }
}
