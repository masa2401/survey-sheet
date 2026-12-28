package com.surveysheet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.fail;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import javax.sql.DataSource;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import com.surveysheet.TestcontainersConfiguration;
import com.surveysheet.dto.request.GroupRequest;
import com.surveysheet.dto.request.SaveSheetRequest;
import com.surveysheet.entity.Sheet;
import com.surveysheet.exception.PdfNotReadyException;
import com.surveysheet.exception.SheetExpiredException;
import com.surveysheet.service.SheetPdfService.Status;
import com.surveysheet.service.definition.Definition;
import com.surveysheet.service.pdf.PdfRenderer;

/**
 * 描画役だけをモックに差し替え、実際の PostgreSQL とキューで、リクエストから保存までの流れを検証する。
 * 同時リクエスト数とキューの上限を 1 にし、1件目の描画を止めている間は、2件目がキューで待ち、3件目が拒否されるようにしている
 */
@SpringBootTest(properties = {
    "survey.dir=../surveys/skill-sheet",
    "app.public-url=http://localhost:5173",
    "app.pdf-page-url=http://app:8080",
    "app.gotenberg-url=http://gotenberg:3000",
    "pdf.max-concurrency=1",
    "pdf.max-queue-size=1" })
@Import(TestcontainersConfiguration.class)
class SheetPdfServiceIntegrationTest {

  private static final byte[] PDF = "%PDF-1.7".getBytes(StandardCharsets.US_ASCII);

  @Autowired
  private SheetPdfService service;

  @Autowired
  private SheetService sheetService;

  @Autowired
  private DefinitionService definitionService;

  @Autowired
  private DataSource dataSource;

  @MockitoBean
  private PdfRenderer renderer;

  private final CountDownLatch release = new CountDownLatch(1);

  // テストが途中で失敗した場合も、止めている描画を終了させる
  @AfterEach
  void releaseRenderer() {
    release.countDown();
  }

  private SaveSheetRequest request(UUID key) {
    Definition definition = definitionService.getDefinition();
    Definition.Group group = definition.survey().groups().getFirst();
    return new SaveSheetRequest(key, definition.version(), "山田", List.of(
        new GroupRequest(group.id(), List.of(new GroupRequest.Question(1, List.of(new GroupRequest.Item(1, 4)))))));
  }

  private void holdRenderer() {
    when(renderer.render(anyString())).thenAnswer(invocation -> {
      release.await(5, TimeUnit.SECONDS);
      return PDF;
    });
  }

  @Test
  @DisplayName("保存のコミット後に描画をリクエストし、完了すると ready になり、PDF をダウンロードできる")
  void generatesPdfAfterCommit() throws Exception {
    AtomicBoolean committed = new AtomicBoolean();
    when(renderer.render(anyString())).thenAnswer(invocation -> {
      String page = invocation.getArgument(0);
      committed.set(sheetExists(UUID.fromString(page.substring(page.indexOf("id=") + 3))));
      return PDF;
    });

    Sheet sheet = service.request(request(UUID.randomUUID()));
    awaitStatus(sheet.getId(), Status.READY);

    verify(renderer).render("http://app:8080/#/result?id=" + sheet.getId());
    assertThat(committed).isTrue();
    SheetPdfService.Download download = service.download(sheet.getId());
    assertThat(download.content()).isEqualTo(PDF);
    assertThat(download.fileName()).isEqualTo(definitionService.getDefinition().display().fileName()
        .replace("{name}", "山田").replace("{date}", LocalDate.now().toString()) + ".pdf");
  }

  @Test
  @DisplayName("描画に失敗した場合、failed になり、PDF は保存されない。同じ API で再試行できる")
  void failsAndRetries() throws Exception {
    UUID key = UUID.randomUUID();
    when(renderer.render(anyString())).thenThrow(new IllegalStateException("描画できない"));

    Sheet sheet = service.request(request(key));
    awaitStatus(sheet.getId(), Status.FAILED);

    verify(renderer).render(anyString());
    assertThatThrownBy(() -> service.download(sheet.getId())).isInstanceOf(PdfNotReadyException.class);

    doReturn(PDF).when(renderer).render(anyString());
    service.request(request(key));
    awaitStatus(sheet.getId(), Status.READY);
  }

  @Test
  @DisplayName("生成中は generating を返し、重複してリクエストしない。完了後も再度リクエストしない")
  void requestsOnlyOnce() throws Exception {
    UUID key = UUID.randomUUID();
    holdRenderer();

    Sheet sheet = service.request(request(key));
    assertThat(service.status(sheet.getId())).isEqualTo(Status.GENERATING);
    service.request(request(key));

    release.countDown();
    awaitStatus(sheet.getId(), Status.READY);
    service.request(request(key));

    verify(renderer, times(1)).render(anyString());
  }

  @Test
  @DisplayName("キューが満杯の場合、描画をリクエストせずに failed にする")
  void rejectsWhenQueueIsFull() throws Exception {
    holdRenderer();

    Sheet running = service.request(request(UUID.randomUUID()));
    Sheet waiting = service.request(request(UUID.randomUUID()));
    Sheet rejected = service.request(request(UUID.randomUUID()));

    assertThat(service.status(rejected.getId())).isEqualTo(Status.FAILED);
    release.countDown();
    awaitStatus(running.getId(), Status.READY);
    awaitStatus(waiting.getId(), Status.READY);
    assertThat(service.status(rejected.getId())).isEqualTo(Status.FAILED);
    verify(renderer, never()).render("http://app:8080/#/result?id=" + rejected.getId());
  }

  @Test
  @DisplayName("PDF の生成を一度もリクエストしていない場合、状態は failed になり、ダウンロードは PdfNotReadyException を投げる")
  void notRequested() {
    Sheet sheet = sheetService.save(request(UUID.randomUUID()));

    assertThat(service.status(sheet.getId())).isEqualTo(Status.FAILED);
    assertThatThrownBy(() -> service.download(sheet.getId())).isInstanceOf(PdfNotReadyException.class);
  }

  @Test
  @DisplayName("期限切れのシートの場合、状態の取得もダウンロードも拒否する")
  void rejectsExpiredSheet() throws Exception {
    when(renderer.render(anyString())).thenReturn(PDF);
    Sheet sheet = service.request(request(UUID.randomUUID()));
    awaitStatus(sheet.getId(), Status.READY);

    expire(sheet.getId());

    assertThatThrownBy(() -> service.status(sheet.getId())).isInstanceOf(SheetExpiredException.class);
    assertThatThrownBy(() -> service.download(sheet.getId())).isInstanceOf(SheetExpiredException.class);
  }

  @Test
  @DisplayName("定期削除でシートを削除すると、PDF の行も削除される")
  void deletesPdfWithSheet() throws Exception {
    when(renderer.render(anyString())).thenReturn(PDF);
    Sheet sheet = service.request(request(UUID.randomUUID()));
    awaitStatus(sheet.getId(), Status.READY);

    expire(sheet.getId());
    sheetService.deleteExpiredSheets();

    assertThat(countPdfRows(sheet.getId())).isZero();
  }

  private void awaitStatus(UUID id, Status expected) throws InterruptedException {
    Instant deadline = Instant.now().plusSeconds(5);
    while (service.status(id) != expected) {
      if (Instant.now().isAfter(deadline)) {
        fail("5秒待っても " + expected + " になりませんでした（現在：" + service.status(id) + "）");
      }
      Thread.sleep(20);
    }
  }

  // DataSource から直接取得した接続は、サービスのトランザクションとは別の接続になる
  private boolean sheetExists(UUID id) throws SQLException {
    return count("select count(*) from sheets where id = ?", id) == 1;
  }

  private int countPdfRows(UUID id) throws SQLException {
    return count("select count(*) from sheet_pdfs where sheet_id = ?", id);
  }

  private int count(String sql, UUID id) throws SQLException {
    try (Connection connection = dataSource.getConnection();
        PreparedStatement statement = connection.prepareStatement(sql)) {
      statement.setObject(1, id);
      try (ResultSet resultSet = statement.executeQuery()) {
        resultSet.next();
        return resultSet.getInt(1);
      }
    }
  }

  private void expire(UUID id) throws SQLException {
    try (Connection connection = dataSource.getConnection();
        PreparedStatement statement = connection.prepareStatement("update sheets set expires_at = ? where id = ?")) {
      statement.setObject(1, Timestamp.from(Instant.now().minusSeconds(60)));
      statement.setObject(2, id);
      statement.executeUpdate();
    }
  }
}
