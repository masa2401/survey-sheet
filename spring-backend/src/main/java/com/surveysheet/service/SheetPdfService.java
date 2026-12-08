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
 * シートの PDF の依頼・状態・ダウンロード。
 * バックエンドが1台で動く前提で、生成中の記録はメモリに持つ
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

  // 完成は sheet_pdfs の行で、失敗は「行も生成中の記録も無い」ことで分かるので、覚えるのは生成中だけ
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

  /** トランザクションの外から保存を呼ぶので、生成の依頼は保存のコミットの後になる */
  public Sheet request(SaveSheetRequest request, String clientAddress) {
    Sheet sheet = sheetService.save(request, clientAddress);
    startGeneration(sheet.getId());
    return sheet;
  }

  public Status status(UUID id) {
    sheetService.findActiveSheet(id);
    // 行より先に読む。後に読むと、2つを読む間に生成が終わったとき failed と答えてしまう
    boolean inProgress = generating.contains(id);
    if (repository.existsById(id)) {
      return Status.READY;
    }
    return inProgress ? Status.GENERATING : Status.FAILED;
  }

  /** ファイル名の日付は、コンテナの時間帯（TZ）で決める */
  public Download download(UUID id) {
    Sheet sheet = sheetService.findActiveSheet(id);
    SheetPdf pdf = repository.findById(id)
        .orElseThrow(() -> new PdfNotReadyException("PDF はまだできていません（" + id + "）。"));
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
      log.warn("PDF の待ち行列が満杯のため、生成を断りました（シート：{}）", id);
    }
  }

  private void generate(UUID id) {
    try {
      repository.insertIfAbsent(id, renderer.render(urls.pdfPage(id)), Instant.now());
    } catch (Exception e) {
      log.warn("PDF の生成に失敗しました（シート：{}）", id, e);
    } finally {
      // 保存のコミットの後に消す。先に消すと、その間の /status が failed になる
      generating.remove(id);
    }
  }
}
