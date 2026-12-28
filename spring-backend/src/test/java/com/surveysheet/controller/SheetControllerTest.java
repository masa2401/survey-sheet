package com.surveysheet.controller;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.hasKey;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.surveysheet.dto.request.SaveSheetRequest;
import com.surveysheet.entity.Sheet;
import com.surveysheet.exception.IdempotencyKeyConflictException;
import com.surveysheet.exception.InvalidRequestException;
import com.surveysheet.exception.PdfNotReadyException;
import com.surveysheet.exception.SheetExpiredException;
import com.surveysheet.exception.SheetNotFoundException;
import com.surveysheet.exception.VersionMismatchException;
import com.surveysheet.service.SheetPdfService;
import com.surveysheet.service.SheetService;
import com.surveysheet.service.SheetUrls;
import com.surveysheet.service.sheet.Answer;
import com.surveysheet.service.sheet.SheetCsv;

@WebMvcTest(controllers = SheetController.class)
class SheetControllerTest {

  private static final UUID ID = UUID.fromString("0b6f3c1e-8a52-4d0e-9c1a-2f4b7d9e6a31");
  private static final UUID KEY = UUID.fromString("5e0c2a77-1f3b-4c8d-a6e9-3b2d1c0f9e84");
  private static final Answer ANSWER = new Answer(List.of(new Answer.Group("common", "共通", List.of(
      new Answer.Question(1, "ツール", List.of(new Answer.Item(2, "Teams", 4)))))));

  private static final String GROUPS = """
      [{ "id": "common", "questions": [{ "id": 1, "items": [{ "id": 2, "value": 4 }] }] }]""";
  private static final String PREVIEW_BODY = """
      { "version": "v1", "groups": %s }""".formatted(GROUPS);
  private static final String SAVE_BODY = """
      { "idempotencyKey": "%s", "version": "v1", "userName": "山田", "groups": %s }""".formatted(KEY, GROUPS);

  @Autowired
  private MockMvc mockMvc;

  @MockitoBean
  private SheetService service;

  @MockitoBean
  private SheetPdfService pdfService;

  @MockitoBean
  private SheetUrls urls;

  private static MockHttpServletRequestBuilder postJson(String path, String body) {
    return post(path).contentType(MediaType.APPLICATION_JSON).content(body);
  }

  private static Sheet sheet() {
    Sheet sheet = mock(Sheet.class);
    when(sheet.getId()).thenReturn(ID);
    when(sheet.getUserName()).thenReturn("山田");
    when(sheet.getAnswer()).thenReturn(ANSWER);
    return sheet;
  }

  @Test
  @DisplayName("プレビュー：文言つきの回答を、groups をトップレベルに置いた形で返す")
  void preview() throws Exception {
    when(service.assemble(eq("v1"), anyList())).thenReturn(ANSWER);

    mockMvc.perform(postJson("/api/sheets/preview", PREVIEW_BODY))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", not(hasKey("userName"))))
        .andExpect(jsonPath("$.groups[0].id").value("common"))
        .andExpect(jsonPath("$.groups[0].label").value("共通"))
        .andExpect(jsonPath("$.groups[0].questions[0].title").value("ツール"))
        .andExpect(jsonPath("$.groups[0].questions[0].items[0].label").value("Teams"))
        .andExpect(jsonPath("$.groups[0].questions[0].items[0].value").value(4));
  }

  @Test
  @DisplayName("URL 共有：保存したシートの ID と共有 URL を返す")
  void share() throws Exception {
    Sheet sheet = sheet();
    when(service.save(any(SaveSheetRequest.class))).thenReturn(sheet);
    when(urls.share(ID)).thenReturn("http://localhost:5173/#/result?id=" + ID);

    mockMvc.perform(postJson("/api/sheets/share", SAVE_BODY))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(ID.toString()))
        .andExpect(jsonPath("$.shareUrl").value("http://localhost:5173/#/result?id=" + ID));
  }

  @Test
  @DisplayName("CSV：保存したシートの ID と、ダウンロードの URL を返す")
  void csv() throws Exception {
    Sheet sheet = sheet();
    when(service.save(any(SaveSheetRequest.class))).thenReturn(sheet);
    when(urls.csvDownload(ID)).thenReturn("http://localhost:8080/api/sheets/" + ID + "/csv");

    mockMvc.perform(postJson("/api/sheets/csv", SAVE_BODY))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.id").value(ID.toString()))
        .andExpect(jsonPath("$.downloadUrl").value("http://localhost:8080/api/sheets/" + ID + "/csv"));
  }

  @Test
  @DisplayName("CSV のダウンロード：UTF-8 の本文と、filename と filename* の両方を含む Content-Disposition を返す")
  void downloadCsv() throws Exception {
    String content = "\uFEFF\"名前\",\"山田\"";
    when(service.csv(ID)).thenReturn(new SheetCsv("山田_アンケート_2026-12-04.csv", content));

    mockMvc.perform(get("/api/sheets/{id}/csv", ID))
        .andExpect(status().isOk())
        .andExpect(header().string("Content-Type", "text/csv;charset=UTF-8"))
        .andExpect(header().string("Content-Disposition", "attachment; filename=\"_________2026-12-04.csv\"; "
            + "filename*=UTF-8''%E5%B1%B1%E7%94%B0_%E3%82%A2%E3%83%B3%E3%82%B1%E3%83%BC%E3%83%88_2026-12-04.csv"))
        .andExpect(content().bytes(content.getBytes(StandardCharsets.UTF_8)));
  }

  @Test
  @DisplayName("CSV のダウンロード：期限切れの場合、410 を返す")
  void downloadCsvExpired() throws Exception {
    when(service.csv(ID)).thenThrow(new SheetExpiredException("期限切れ", 5));

    mockMvc.perform(get("/api/sheets/{id}/csv", ID))
        .andExpect(status().isGone())
        .andExpect(jsonPath("$.type").value("/problems/sheet-expired"));
  }

  @Test
  @DisplayName("PDF 生成：保存したシートの ID と、ダウンロードの URL を 202 で返す")
  void pdf() throws Exception {
    Sheet sheet = sheet();
    when(pdfService.request(any(SaveSheetRequest.class))).thenReturn(sheet);
    when(urls.pdfDownload(ID)).thenReturn("http://localhost:8080/api/sheets/" + ID + "/pdf");

    mockMvc.perform(postJson("/api/sheets/pdf", SAVE_BODY))
        .andExpect(status().isAccepted())
        .andExpect(jsonPath("$.id").value(ID.toString()))
        .andExpect(jsonPath("$.downloadUrl").value("http://localhost:8080/api/sheets/" + ID + "/pdf"));
  }

  @Test
  @DisplayName("PDF の状態：ready・generating・failed を小文字で返す")
  void pdfStatus() throws Exception {
    when(pdfService.status(ID)).thenReturn(SheetPdfService.Status.GENERATING);

    mockMvc.perform(get("/api/sheets/{id}/pdf/status", ID))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("generating"));
  }

  @Test
  @DisplayName("PDF のダウンロード：PDF の本文と、filename と filename* の両方を含む Content-Disposition を返す")
  void downloadPdf() throws Exception {
    byte[] content = "%PDF-1.7".getBytes(StandardCharsets.US_ASCII);
    when(pdfService.download(ID)).thenReturn(new SheetPdfService.Download("山田_アンケート_2026-12-04.pdf", content));

    mockMvc.perform(get("/api/sheets/{id}/pdf", ID))
        .andExpect(status().isOk())
        .andExpect(header().string("Content-Type", "application/pdf"))
        .andExpect(header().string("Content-Disposition", "attachment; filename=\"_________2026-12-04.pdf\"; "
            + "filename*=UTF-8''%E5%B1%B1%E7%94%B0_%E3%82%A2%E3%83%B3%E3%82%B1%E3%83%BC%E3%83%88_2026-12-04.pdf"))
        .andExpect(content().bytes(content));
  }

  @Test
  @DisplayName("PDF のダウンロード：PDF がまだ無い場合、type が pdf-not-ready の 404 を返す")
  void downloadPdfNotReady() throws Exception {
    when(pdfService.download(ID)).thenThrow(new PdfNotReadyException("未生成"));

    mockMvc.perform(get("/api/sheets/{id}/pdf", ID))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.type").value("/problems/pdf-not-ready"));
  }

  @Test
  @DisplayName("シートの取得：名前と文言つきの回答を、userName と groups をトップレベルに置いた形で返す")
  void find() throws Exception {
    Sheet sheet = sheet();
    when(service.findActiveSheet(ID)).thenReturn(sheet);

    mockMvc.perform(get("/api/sheets/{id}", ID))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$", not(hasKey("answer"))))
        .andExpect(jsonPath("$.userName").value("山田"))
        .andExpect(jsonPath("$.groups[0].questions[0].items[0].value").value(4));
  }

  @Test
  @DisplayName("シートが無い場合、type が sheet-not-found の 404 を返す")
  void notFound() throws Exception {
    when(service.findActiveSheet(ID)).thenThrow(new SheetNotFoundException("シートが無い"));

    mockMvc.perform(get("/api/sheets/{id}", ID))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.type").value("/problems/sheet-not-found"));
  }

  @Test
  @DisplayName("ID が UUID の形式でない場合も、シートが無いものとして 404 を返す")
  void malformedId() throws Exception {
    mockMvc.perform(get("/api/sheets/{id}", "not-a-uuid"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.type").value("/problems/sheet-not-found"));
  }

  @Test
  @DisplayName("期限切れの場合、type が sheet-expired の 410 を、期限の日数とともに返す")
  void expired() throws Exception {
    when(service.findActiveSheet(ID)).thenThrow(new SheetExpiredException("期限切れ", 5));

    mockMvc.perform(get("/api/sheets/{id}", ID))
        .andExpect(status().isGone())
        .andExpect(jsonPath("$.type").value("/problems/sheet-expired"))
        .andExpect(jsonPath("$.expiryDays").value(5));
  }

  @Test
  @DisplayName("バージョンが異なる場合、type が version-mismatch の 409 を返す")
  void versionMismatch() throws Exception {
    when(service.assemble(eq("v1"), anyList())).thenThrow(new VersionMismatchException("バージョンが異なる"));

    mockMvc.perform(postJson("/api/sheets/preview", PREVIEW_BODY))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.type").value("/problems/version-mismatch"));
  }

  @Test
  @DisplayName("同じ冪等キーで内容が異なる場合、type が idempotency-key-conflict の 422 を返す")
  void idempotencyKeyConflict() throws Exception {
    when(service.save(any(SaveSheetRequest.class))).thenThrow(new IdempotencyKeyConflictException("内容が異なる"));

    mockMvc.perform(postJson("/api/sheets/share", SAVE_BODY))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.type").value("/problems/idempotency-key-conflict"));
  }

  @Test
  @DisplayName("定義と一致しない場合や名前の規則に違反する場合、type が about:blank の 400 を返す（type のキーは省略する）")
  void invalidRequest() throws Exception {
    when(service.save(any(SaveSheetRequest.class))).thenThrow(new InvalidRequestException("規則に違反"));

    mockMvc.perform(postJson("/api/sheets/share", SAVE_BODY))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$", not(hasKey("type"))));
  }

  @Test
  @DisplayName("評価が 1〜5 の範囲外の場合、400 を返す")
  void valueOutOfRange() throws Exception {
    mockMvc.perform(postJson("/api/sheets/preview", PREVIEW_BODY.replace("\"value\": 4", "\"value\": 6")))
        .andExpect(status().isBadRequest());
  }

  @Test
  @DisplayName("冪等キーが無い場合、400 を返す")
  void missingIdempotencyKey() throws Exception {
    mockMvc.perform(postJson("/api/sheets/share", SAVE_BODY.replace("\"idempotencyKey\": \"" + KEY + "\",", "")))
        .andExpect(status().isBadRequest());
  }

  @Test
  @DisplayName("名前が空白だけの場合、400 を返す")
  void blankUserName() throws Exception {
    mockMvc.perform(postJson("/api/sheets/share", SAVE_BODY.replace("\"山田\"", "\"  \"")))
        .andExpect(status().isBadRequest());
  }

  @Test
  @DisplayName("グループが上限（10件）を超える場合、400 を返す")
  void tooManyGroups() throws Exception {
    String group = "{ \"id\": \"g\", \"questions\": [] }";
    String groups = "[" + String.join(",", Collections.nCopies(11, group)) + "]";

    mockMvc.perform(postJson("/api/sheets/preview", "{ \"version\": \"v1\", \"groups\": " + groups + " }"))
        .andExpect(status().isBadRequest());
  }

  @Test
  @DisplayName("本文が 1 MB を超える場合、413 を返す")
  void bodyTooLarge() throws Exception {
    String body = "{ \"version\": \"" + "a".repeat(1024 * 1024) + "\", \"groups\": [] }";

    mockMvc.perform(postJson("/api/sheets/preview", body))
        .andExpect(status().isContentTooLarge());
  }

  @Test
  @DisplayName("本文を JSON として解析できない場合、400 を返す")
  void malformedJson() throws Exception {
    mockMvc.perform(postJson("/api/sheets/preview", "{ invalid json"))
        .andExpect(status().isBadRequest());
  }

  @Test
  @DisplayName("未対応のメソッドの場合、500 ではなく 405 を返す")
  void unsupportedMethod() throws Exception {
    mockMvc.perform(delete("/api/sheets/{id}", ID))
        .andExpect(status().isMethodNotAllowed());
  }
}
