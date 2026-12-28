package com.surveysheet.service;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.stereotype.Service;

import com.surveysheet.dto.request.SaveSheetRequest;
import com.surveysheet.entity.Sheet;
import com.surveysheet.entity.SheetPdf;
import com.surveysheet.exception.PdfNotReadyException;
import com.surveysheet.repository.SheetPdfRepository;
import com.surveysheet.service.pdf.PdfRenderer;
import com.surveysheet.service.sheet.SheetFileName;

import lombok.extern.slf4j.Slf4j;

/**
 * シートの PDF の生成リクエスト・状態の取得・ダウンロードを扱う。
 * バックエンドが1台で動作する前提で、生成中の記録をメモリに保持する
 */
@Slf4j
@Service
public class SheetPdfService {

  public enum Status {
    READY, GENERATING, FAILED
  }

  public record Download(String fileName, byte[] content) {
  }

  private final SheetService sheetService;
  private final DefinitionService definitionService;
  private final SheetPdfRepository repository;
  private final PdfRenderer renderer;
  private final SheetUrls urls;
  private final TaskExecutor executor;

  // 完了は sheet_pdfs に行があること、失敗は行も生成中の記録も無いことで判定できるため、生成中の ID だけを保持する
  private final Set<UUID> generating = ConcurrentHashMap.newKeySet();

  public SheetPdfService(SheetService sheetService, DefinitionService definitionService,
      SheetPdfRepository repository, PdfRenderer renderer, SheetUrls urls,
      @Qualifier("pdfExecutor") TaskExecutor executor) {
    this.sheetService = sheetService;
    this.definitionService = definitionService;
    this.repository = repository;
    this.renderer = renderer;
    this.urls = urls;
    this.executor = executor;
  }

  /** トランザクションの外から保存を呼び出すため、生成のリクエストは保存のコミット後になる */
  public Sheet request(SaveSheetRequest request) {
    Sheet sheet = sheetService.save(request);
    startGeneration(sheet.getId());
    return sheet;
  }

  public Status status(UUID id) {
    sheetService.findActiveSheet(id);
    // 行より先に確認する。後に確認すると、2つの確認の間に生成が終わった場合に failed を返してしまう
    boolean inProgress = generating.contains(id);
    if (repository.existsById(id)) {
      return Status.READY;
    }
    return inProgress ? Status.GENERATING : Status.FAILED;
  }

  /** ファイル名の日付は、コンテナのタイムゾーン（TZ）に従う */
  public Download download(UUID id) {
    Sheet sheet = sheetService.findActiveSheet(id);
    SheetPdf pdf = repository.findById(id)
        .orElseThrow(() -> new PdfNotReadyException("PDF はまだ生成されていません（" + id + "）。"));
    String fileName = SheetFileName.of(definitionService.getDefinition().display().fileName(), sheet.getUserName(),
        LocalDate.now(), "pdf");
    return new Download(fileName, pdf.getContent());
  }

  private void startGeneration(UUID id) {
    if (!generating.add(id)) {
      return;
    }
    if (repository.existsById(id)) {
      generating.remove(id);
      return;
    }
    try {
      executor.execute(() -> generate(id));
    } catch (TaskRejectedException e) {
      generating.remove(id);
      log.warn("PDF 生成のキューが満杯のため、リクエストを拒否しました（シート：{}）", id);
    }
  }

  private void generate(UUID id) {
    try {
      repository.insertIfAbsent(id, renderer.render(urls.pdfPage(id)), Instant.now());
    } catch (Exception e) {
      log.warn("PDF の生成に失敗しました（シート：{}）", id, e);
    } finally {
      // 保存のコミット後に削除する。先に削除すると、その間の /status が failed になる
      generating.remove(id);
    }
  }
}
