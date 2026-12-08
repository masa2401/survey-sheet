package com.surveysheet.controller;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;
import java.util.UUID;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.surveysheet.dto.request.PreviewSheetRequest;
import com.surveysheet.dto.request.SaveSheetRequest;
import com.surveysheet.dto.response.DownloadSheetResponse;
import com.surveysheet.dto.response.PdfStatusResponse;
import com.surveysheet.dto.response.PreviewSheetResponse;
import com.surveysheet.dto.response.ShareSheetResponse;
import com.surveysheet.dto.response.SheetResponse;
import com.surveysheet.entity.Sheet;
import com.surveysheet.service.SheetPdfService;
import com.surveysheet.service.SheetService;
import com.surveysheet.service.SheetUrls;
import com.surveysheet.service.TrustedProxies;
import com.surveysheet.service.sheet.SheetCsv;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/sheets")
@RequiredArgsConstructor
public class SheetController {
  private final SheetService sheetService;
  private final SheetPdfService sheetPdfService;
  private final TrustedProxies trustedProxies;
  private final SheetUrls sheetUrls;

  @PostMapping("/preview")
  public PreviewSheetResponse preview(@RequestBody @Valid PreviewSheetRequest request) {
    return new PreviewSheetResponse(sheetService.assemble(request.version(), request.groups()).groups());
  }

  @PostMapping("/share")
  public ShareSheetResponse share(@RequestBody @Valid SaveSheetRequest request, HttpServletRequest http) {
    Sheet sheet = sheetService.save(request, clientAddress(http));
    return new ShareSheetResponse(sheet.getId(), sheetUrls.share(sheet.getId()));
  }

  /** 保存の後は、PDF の状態（生成中・完了・失敗）によらず 202 を返す */
  @PostMapping("/pdf")
  public ResponseEntity<DownloadSheetResponse> pdf(@RequestBody @Valid SaveSheetRequest request,
      HttpServletRequest http) {
    Sheet sheet = sheetPdfService.request(request, clientAddress(http));
    return ResponseEntity.accepted().body(new DownloadSheetResponse(sheet.getId(), sheetUrls.pdfDownload(sheet.getId())));
  }

  @PostMapping("/csv")
  public DownloadSheetResponse csv(@RequestBody @Valid SaveSheetRequest request, HttpServletRequest http) {
    Sheet sheet = sheetService.save(request, clientAddress(http));
    return new DownloadSheetResponse(sheet.getId(), sheetUrls.csvDownload(sheet.getId()));
  }

  @GetMapping("/{id}")
  public SheetResponse find(@PathVariable UUID id) {
    Sheet sheet = sheetService.findActiveSheet(id);
    return new SheetResponse(sheet.getUserName(), sheet.getAnswer().groups());
  }

  @GetMapping("/{id}/pdf/status")
  public PdfStatusResponse pdfStatus(@PathVariable UUID id) {
    return new PdfStatusResponse(sheetPdfService.status(id).name().toLowerCase(Locale.ROOT));
  }

  @GetMapping("/{id}/pdf")
  public ResponseEntity<byte[]> downloadPdf(@PathVariable UUID id) {
    SheetPdfService.Download pdf = sheetPdfService.download(id);
    return attachment(MediaType.APPLICATION_PDF, pdf.fileName(), pdf.content());
  }

  @GetMapping("/{id}/csv")
  public ResponseEntity<byte[]> downloadCsv(@PathVariable UUID id) {
    SheetCsv csv = sheetService.csv(id);
    return attachment(new MediaType("text", "csv", StandardCharsets.UTF_8), csv.fileName(),
        csv.content().getBytes(StandardCharsets.UTF_8));
  }

  private static ResponseEntity<byte[]> attachment(MediaType type, String fileName, byte[] body) {
    return ResponseEntity.ok()
        .contentType(type)
        .header(HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment().filename(fileName, StandardCharsets.UTF_8).build().toString())
        .body(body);
  }

  private String clientAddress(HttpServletRequest http) {
    return trustedProxies.clientAddress(http.getRemoteAddr(),
        Collections.list(http.getHeaders("X-Forwarded-For")));
  }
}
