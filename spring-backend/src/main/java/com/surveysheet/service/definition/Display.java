package com.surveysheet.service.definition;

import java.util.List;
import java.util.Map;

/** display.json に既定値を適用した表示設定。値が無い項目（バナーが無い場合など）は null にする */
public record Display(
    String appName,
    String appIcon,
    String fileName,
    Scale scale,
    Map<String, String> groupIcons,
    Top top,
    Result result,
    Csv csv) {

  public record Scale(String name, List<String> levels) {
  }

  public record Top(List<String> banner, String heading) {
  }

  public record Result(String heading) {
  }

  public record Csv(String itemHeading) {
  }
}
