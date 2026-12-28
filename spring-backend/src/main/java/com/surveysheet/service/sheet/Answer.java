package com.surveysheet.service.sheet;

import java.util.List;

/** 文言つきの回答。回答した時点の文言とともに、シートの answer 列に保存する */
public record Answer(List<Group> groups) {

  public record Group(String id, String label, List<Question> questions) {
  }

  public record Question(int id, String title, List<Item> items) {
  }

  public record Item(int id, String label, int value) {
  }
}
