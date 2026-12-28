package com.surveysheet.service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.surveysheet.config.SheetConfig;
import com.surveysheet.dto.request.GroupRequest;
import com.surveysheet.dto.request.SaveSheetRequest;
import com.surveysheet.entity.Sheet;
import com.surveysheet.exception.IdempotencyKeyConflictException;
import com.surveysheet.exception.InvalidRequestException;
import com.surveysheet.exception.SheetExpiredException;
import com.surveysheet.exception.SheetNotFoundException;
import com.surveysheet.exception.VersionMismatchException;
import com.surveysheet.repository.SheetRepository;
import com.surveysheet.service.definition.Definition;
import com.surveysheet.service.sheet.Answer;
import com.surveysheet.service.sheet.AnswerAssembler;
import com.surveysheet.service.sheet.SheetCsv;

import lombok.extern.slf4j.Slf4j;
import tools.jackson.databind.json.JsonMapper;

@Slf4j
@Service
public class SheetService {

  private final SheetRepository repository;
  private final DefinitionService definitionService;
  private final SheetConfig sheetConfig;
  private final JsonMapper jsonMapper;

  public SheetService(SheetRepository repository, DefinitionService definitionService,
      SheetConfig sheetConfig, JsonMapper jsonMapper) {
    this.repository = repository;
    this.definitionService = definitionService;
    this.sheetConfig = sheetConfig;
    this.jsonMapper = jsonMapper;
  }

  /** バージョンを確認し、定義と照合して文言つきの回答を作る。プレビューと保存の両方で使う */
  public Answer assemble(String version, List<GroupRequest> groups) {
    Definition definition = definitionService.getDefinition();
    if (!definition.version().equals(version)) {
      throw new VersionMismatchException("定義のバージョンが変わっています（送信されたバージョン：" + version + "）。");
    }
    return AnswerAssembler.assemble(definition.survey(), groups);
  }

  @Transactional
  public Sheet save(SaveSheetRequest request) {
    Answer answer = assemble(request.version(), request.groups());
    checkUserName(request.userName());
    UUID key = request.idempotencyKey();
    Instant now = Instant.now();

    Optional<Sheet> existing = repository.findByIdempotencyKey(key);
    if (existing.isPresent()) {
      if (!existing.get().isExpiredAt(now)) {
        return sameOrConflict(existing.get(), request.userName(), answer);
      }
      repository.deleteSheet(existing.get().getId());
    }

    repository.insertIfAbsent(UUID.randomUUID(), key, request.userName(), jsonMapper.writeValueAsString(answer),
        now, now.plus(Duration.ofDays(sheetConfig.getExpiryDays())));
    return sameOrConflict(repository.findByIdempotencyKey(key).orElseThrow(), request.userName(), answer);
  }

  /** シートの有無と期限を確認する。シートの取得・PDF の状態の取得・ダウンロードのすべてで使う */
  @Transactional(readOnly = true)
  public Sheet findActiveSheet(UUID id) {
    Sheet sheet = repository.findById(id)
        .orElseThrow(() -> new SheetNotFoundException("シートが見つかりません（" + id + "）。"));
    if (sheet.isExpiredAt(Instant.now())) {
      throw new SheetExpiredException("シートの期限が切れています（" + id + "）。",
          sheetConfig.getExpiryDays());
    }
    return sheet;
  }

  /** ファイル名の日付は、コンテナのタイムゾーン（TZ）に従う */
  public SheetCsv csv(UUID id) {
    Sheet sheet = findActiveSheet(id);
    return SheetCsv.of(sheet.getUserName(), sheet.getAnswer(), definitionService.getDefinition().display(),
        LocalDate.now());
  }

  @Scheduled(cron = "${sheet.cleanup.cron:0 0 3 * * *}")
  @Transactional
  public void deleteExpiredSheets() {
    int deleted = repository.deleteExpiredAt(Instant.now());
    if (deleted > 0) {
      log.info("期限切れのシートを{}件削除しました", deleted);
    }
  }

  private Sheet sameOrConflict(Sheet sheet, String userName, Answer answer) {
    if (sheet.getUserName().equals(userName) && sheet.getAnswer().equals(answer)) {
      return sheet;
    }
    log.warn("同じ冪等キーで、保存済みのシートと内容が異なるリクエストを受信しました（冪等キー：{}）", sheet.getIdempotencyKey());
    throw new IdempotencyKeyConflictException("同じ冪等キーで、名前または回答が異なるシートが保存されています。");
  }

  private void checkUserName(String userName) {
    int max = sheetConfig.getUserNameMaxLength();
    if (userName.length() > max) {
      throw new InvalidRequestException("名前が " + userName.length() + " 文字あります。" + max + " 文字までにしてください。");
    }
  }
}
