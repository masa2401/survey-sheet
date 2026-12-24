package com.surveysheet.service.definition;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import com.surveysheet.exception.StartupException;

import tools.jackson.databind.JsonNode;

/**
 * config.json から、アプリの設定を作る。
 * 起動時・検証コマンド・テストから同じ処理を呼ぶ
 */
public final class AppConfigLoader {

  public static final String CONFIG_FILE = "config.json";

  private final DefinitionFileParser parser = new DefinitionFileParser();
  private final SchemaValidator schema = SchemaValidator.load("config.schema.json");

  public sealed interface Result permits Loaded, Invalid {
  }

  public record Loaded(AppConfig config) implements Result {
  }

  public record Invalid(List<DefinitionError> errors) implements Result {
    public Invalid {
      errors = List.copyOf(errors);
    }
  }

  /** CONFIG_FILE の config.json を読む。読めないときや間違いがあるときは、起動を止める文で投げる */
  public AppConfig loadFrom(String configFile) {
    if (configFile.isBlank()) {
      throw new StartupException("環境変数 CONFIG_FILE が設定されていません。config.json の場所を指定してください。");
    }
    Path file = Path.of(configFile);
    if (!Files.isRegularFile(file)) {
      throw new StartupException("config.json がありません（" + configFile + "）。");
    }

    return switch (load(DefinitionFileParser.read(file))) {
      case Loaded loaded -> loaded.config();
      case Invalid invalid -> throw new StartupException(DefinitionError.report("設定ファイル", invalid.errors()));
    };
  }

  public Result load(byte[] configBytes) {
    List<DefinitionError> errors = new ArrayList<>();
    JsonNode config = parser.parse(CONFIG_FILE, configBytes, errors);
    if (config != null) {
      schema.validate(config).forEach(v -> errors.add(new DefinitionError(CONFIG_FILE, v.paths()
          .stream()
          .map(path -> path.isRoot() ? "" : path.toString())
          .toList(), v.message())));
    }
    if (!errors.isEmpty()) {
      return new Invalid(errors);
    }
    return new Loaded(new AppConfig(
        config.path("userNameMaxLength").asInt(AppConfig.DEFAULT_USER_NAME_MAX_LENGTH),
        config.path("sheetExpiryDays").asInt(AppConfig.DEFAULT_SHEET_EXPIRY_DAYS)));
  }
}
