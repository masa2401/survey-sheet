package com.surveysheet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import javax.sql.DataSource;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import com.surveysheet.TestcontainersConfiguration;
import com.surveysheet.dto.request.GroupRequest;
import com.surveysheet.dto.request.SaveSheetRequest;
import com.surveysheet.entity.Sheet;
import com.surveysheet.exception.IdempotencyKeyConflictException;
import com.surveysheet.exception.InvalidRequestException;
import com.surveysheet.exception.SheetExpiredException;
import com.surveysheet.exception.SheetNotFoundException;
import com.surveysheet.exception.VersionMismatchException;
import com.surveysheet.service.definition.Definition;
import com.surveysheet.service.sheet.SheetCsv;

/** 実際の PostgreSQL（Testcontainers）で、jsonb の列・一意制約・トランザクションに依存する動作を検証する */
@SpringBootTest(properties = {
    "survey.dir=../surveys/skill-sheet",
    "app.public-url=http://localhost:5173",
    "app.gotenberg-url=http://gotenberg:3000" })
@Import(TestcontainersConfiguration.class)
class SheetServiceIntegrationTest {

  @Autowired
  private SheetService service;

  @Autowired
  private DefinitionService definitionService;

  @Autowired
  private DataSource dataSource;

  private SaveSheetRequest request(UUID key, String userName, int value) {
    Definition definition = definitionService.getDefinition();
    Definition.Group group = definition.survey().groups().getFirst();
    return new SaveSheetRequest(key, definition.version(), userName, List.of(
        new GroupRequest(group.id(), List.of(new GroupRequest.Question(1, List.of(new GroupRequest.Item(1, value)))))));
  }

  @Test
  @DisplayName("文言つきの回答を jsonb の列に1行で保存し、同じ内容を取得できる")
  void savesAndReadsAnswer() {
    Definition.Group group = definitionService.getDefinition().survey().groups().getFirst();

    Sheet saved = service.save(request(UUID.randomUUID(), "山田", 4));
    Sheet found = service.findActiveSheet(saved.getId());

    assertThat(found.getUserName()).isEqualTo("山田");
    assertThat(found.getAnswer()).isEqualTo(saved.getAnswer());
    assertThat(found.getAnswer().groups().getFirst().label()).isEqualTo(group.label());
    assertThat(found.getAnswer().groups().getFirst().questions().getFirst().items().getFirst().value()).isEqualTo(4);
    assertThat(Duration.between(found.getCreatedAt(), found.getExpiresAt())).isEqualTo(Duration.ofDays(5));
  }

  @Test
  @DisplayName("同じ冪等キーで同じ内容の場合、新しく保存せずに同じシートを返す")
  void returnsSameSheetForSameKey() throws SQLException {
    UUID key = UUID.randomUUID();
    Sheet first = service.save(request(key, "山田", 4));
    Sheet second = service.save(request(key, "山田", 4));

    assertThat(second.getId()).isEqualTo(first.getId());
    assertThat(countRows(key)).isEqualTo(1);
  }

  @Test
  @DisplayName("同じ冪等キーで名前か回答が異なる場合、拒否する")
  void rejectsDifferentContentForSameKey() {
    UUID key = UUID.randomUUID();
    service.save(request(key, "山田", 4));

    assertThatThrownBy(() -> service.save(request(key, "佐藤", 4)))
        .isInstanceOf(IdempotencyKeyConflictException.class);
    assertThatThrownBy(() -> service.save(request(key, "山田", 5)))
        .isInstanceOf(IdempotencyKeyConflictException.class);
  }

  @Test
  @DisplayName("同じ冪等キーの期限切れの行が残っている場合、削除してから新しく保存する")
  void replacesExpiredSheetWithSameKey() throws SQLException {
    UUID key = UUID.randomUUID();
    Sheet expired = service.save(request(key, "山田", 4));
    expire(expired.getId());

    Sheet saved = service.save(request(key, "佐藤", 2));

    assertThat(saved.getId()).isNotEqualTo(expired.getId());
    assertThat(saved.getUserName()).isEqualTo("佐藤");
    assertThat(countRows(key)).isEqualTo(1);
  }

  @Test
  @DisplayName("同じ冪等キーのリクエストが同時に届いた場合、1行にまとめて同じシートを返す")
  void mergesConcurrentRequests() throws Exception {
    UUID key = UUID.randomUUID();
    CountDownLatch start = new CountDownLatch(1);
    try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
      List<Future<Sheet>> results = List.of(
          executor.submit(() -> {
            start.await();
            return service.save(request(key, "山田", 4));
          }),
          executor.submit(() -> {
            start.await();
            return service.save(request(key, "山田", 4));
          }));
      start.countDown();

      assertThat(results.get(0).get().getId()).isEqualTo(results.get(1).get().getId());
    }
    assertThat(countRows(key)).isEqualTo(1);
  }

  @Test
  @DisplayName("バージョンが異なる場合、拒否する")
  void rejectsOtherVersion() {
    SaveSheetRequest current = request(UUID.randomUUID(), "山田", 4);
    SaveSheetRequest old = new SaveSheetRequest(current.idempotencyKey(), "old", "山田", current.groups());

    assertThatThrownBy(() -> service.save(old))
        .isInstanceOf(VersionMismatchException.class);
  }

  @Test
  @DisplayName("名前の文字数は UTF-16 の単位で数え、上限（20）を超える場合は拒否する")
  void checksUserNameLength() {
    String twenty = "😀".repeat(10);

    assertThat(service.save(request(UUID.randomUUID(), twenty, 4)).getUserName()).isEqualTo(twenty);
    assertThatThrownBy(() -> service.save(request(UUID.randomUUID(), twenty + "a", 4)))
        .isInstanceOf(InvalidRequestException.class)
        .hasMessage("名前が 21 文字あります。20 文字までにしてください。");
  }

  @Test
  @DisplayName("シートが無い場合、SheetNotFoundException を投げる")
  void throwsWhenNotFound() {
    assertThatThrownBy(() -> service.findActiveSheet(UUID.randomUUID()))
        .isInstanceOf(SheetNotFoundException.class);
  }

  @Test
  @DisplayName("期限切れのシートの場合、現在の設定の期限の日数を持つ例外を投げる")
  void throwsWhenExpired() throws SQLException {
    Sheet sheet = service.save(request(UUID.randomUUID(), "山田", 4));
    expire(sheet.getId());

    assertThatThrownBy(() -> service.findActiveSheet(sheet.getId()))
        .isInstanceOfSatisfying(SheetExpiredException.class, e -> assertThat(e.getExpiryDays()).isEqualTo(5));
  }

  @Test
  @DisplayName("CSV は、保存したシートと現在の表示設定から作り、ファイル名に今日の日付を含める")
  void buildsCsvFromSavedSheet() {
    Definition definition = definitionService.getDefinition();
    Definition.Question question = definition.survey().groups().getFirst().questions().getFirst();
    Sheet sheet = service.save(request(UUID.randomUUID(), "山田", 4));

    SheetCsv csv = service.csv(sheet.getId());

    assertThat(csv.fileName()).isEqualTo(definition.display().fileName()
        .replace("{name}", "山田").replace("{date}", LocalDate.now().toString()) + ".csv");
    assertThat(csv.content()).contains("\"" + definition.display().scale().name() + "の説明\"");
    assertThat(csv.content()).endsWith(
        "\"" + question.title() + "\",\"" + question.items().getFirst().label() + "\",\"★★★★☆\"");
  }

  @Test
  @DisplayName("期限切れのシートの場合、CSV を作らない")
  void rejectsCsvWhenExpired() throws SQLException {
    Sheet sheet = service.save(request(UUID.randomUUID(), "山田", 4));
    expire(sheet.getId());

    assertThatThrownBy(() -> service.csv(sheet.getId()))
        .isInstanceOf(SheetExpiredException.class);
  }

  @Test
  @DisplayName("定期削除で、期限切れのシートだけを削除する")
  void deletesExpiredSheets() throws SQLException {
    UUID expiredKey = UUID.randomUUID();
    UUID activeKey = UUID.randomUUID();
    expire(service.save(request(expiredKey, "山田", 4)).getId());
    service.save(request(activeKey, "山田", 4));

    service.deleteExpiredSheets();

    assertThat(countRows(expiredKey)).isZero();
    assertThat(countRows(activeKey)).isEqualTo(1);
  }

  // DataSource から直接取得した接続は、サービスのトランザクションとは別の接続になる
  private void expire(UUID id) throws SQLException {
    try (Connection connection = dataSource.getConnection();
        PreparedStatement statement = connection.prepareStatement("update sheets set expires_at = ? where id = ?")) {
      statement.setObject(1, Timestamp.from(Instant.now().minusSeconds(60)));
      statement.setObject(2, id);
      statement.executeUpdate();
    }
  }

  private int countRows(UUID idempotencyKey) throws SQLException {
    try (Connection connection = dataSource.getConnection();
        PreparedStatement statement = connection.prepareStatement(
            "select count(*) from sheets where idempotency_key = ?")) {
      statement.setObject(1, idempotencyKey);
      try (ResultSet resultSet = statement.executeQuery()) {
        resultSet.next();
        return resultSet.getInt(1);
      }
    }
  }
}
