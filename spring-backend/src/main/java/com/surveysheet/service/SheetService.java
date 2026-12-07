package com.surveysheet.service;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.surveysheet.dto.request.GroupRequest;
import com.surveysheet.dto.request.SaveSheetRequest;
import com.surveysheet.entity.Sheet;
import com.surveysheet.exception.IdempotencyKeyConflictException;
import com.surveysheet.exception.InvalidRequestException;
import com.surveysheet.exception.SheetExpiredException;
import com.surveysheet.exception.SheetNotFoundException;
import com.surveysheet.exception.StartupException;
import com.surveysheet.exception.VersionMismatchException;
import com.surveysheet.repository.SheetRepository;
import com.surveysheet.service.definition.Definition;
import com.surveysheet.service.sheet.Answer;
import com.surveysheet.service.sheet.AnswerAssembler;
import com.surveysheet.service.sheet.SheetCsv;

import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import tools.jackson.databind.json.JsonMapper;

@Slf4j
@Service
public class SheetService {

  private static final int EXPIRY_DAYS_LIMIT = 365;

  private final SheetRepository repository;
  private final DefinitionService definitionService;
  private final SaveRateLimiter rateLimiter;
  private final JsonMapper jsonMapper;

  @Getter
  private final int expiryDays;

  public SheetService(SheetRepository repository, DefinitionService definitionService, SaveRateLimiter rateLimiter,
      JsonMapper jsonMapper, @Value("${sheet.expiry-days:5}") String expiryDays) {
    this.repository = repository;
    this.definitionService = definitionService;
    this.rateLimiter = rateLimiter;
    this.jsonMapper = jsonMapper;
    this.expiryDays = parseExpiryDays(expiryDays);
  }

  /** 版を確かめ、定義と照合して文言つきの回答を作る。組み立てと保存で、この1つの処理を使う */
  public Answer assemble(String version, List<GroupRequest> groups) {
    Definition definition = definitionService.getDefinition();
    if (!definition.version().equals(version)) {
      throw new VersionMismatchException("定義の版が変わっています（送られた版：" + version + "）。");
    }
    return AnswerAssembler.assemble(definition.survey(), groups);
  }

  @Transactional
  public Sheet save(SaveSheetRequest request, String clientAddress) {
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

    rateLimiter.checkAndRecord(clientAddress);
    repository.insertIfAbsent(UUID.randomUUID(), key, request.userName(), jsonMapper.writeValueAsString(answer),
        now, now.plus(Duration.ofDays(expiryDays)));
    return sameOrConflict(repository.findByIdempotencyKey(key).orElseThrow(), request.userName(), answer);
  }

  /** シートの有無と期限を確かめる。読み出し・PDF の状態・ダウンロードで、この1つの処理を使う */
  @Transactional(readOnly = true)
  public Sheet findActiveSheet(UUID id) {
    Sheet sheet = repository.findById(id)
        .orElseThrow(() -> new SheetNotFoundException("シートが見つかりません（" + id + "）。"));
    if (sheet.isExpiredAt(Instant.now())) {
      throw new SheetExpiredException("シートの期限が切れています（" + id + "）。", expiryDays);
    }
    return sheet;
  }

  /** ファイル名の日付は、コンテナの時間帯（TZ）で決める */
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
    log.warn("同じ冪等キーで、保存したシートと中身の違うリクエストが届きました（冪等キー：{}）", sheet.getIdempotencyKey());
    throw new IdempotencyKeyConflictException("同じ冪等キーで、名前か回答の違うシートが保存されています。");
  }

  private void checkUserName(String userName) {
    int max = definitionService.getUserNameMaxLength();
    if (userName.length() > max) {
      throw new InvalidRequestException("名前が " + userName.length() + " 文字あります。" + max + " 文字までにしてください。");
    }
  }

  private static int parseExpiryDays(String value) {
    try {
      int parsed = Integer.parseInt(value.trim());
      if (parsed >= 1 && parsed <= EXPIRY_DAYS_LIMIT) {
        return parsed;
      }
    } catch (NumberFormatException e) {
      // 下の例外にまとめる
    }
    throw new StartupException("SHEET_EXPIRY_DAYS は 1〜" + EXPIRY_DAYS_LIMIT + " の整数にしてください（今の値：" + value + "）。");
  }
}
