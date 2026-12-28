package com.surveysheet.repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.surveysheet.entity.Sheet;

public interface SheetRepository extends JpaRepository<Sheet, UUID> {

  Optional<Sheet> findByIdempotencyKey(UUID idempotencyKey);

  /** 同じ冪等キーの行がすでにある場合は何もしない。同時に届いたリクエストも、一意制約により1行にまとまる */
  @Modifying
  @Query(nativeQuery = true, value = """
      insert into sheets (id, idempotency_key, user_name, answer, created_at, expires_at)
      values (:id, :idempotencyKey, :userName, cast(:answer as jsonb), :createdAt, :expiresAt)
      on conflict (idempotency_key) do nothing
      """)
  int insertIfAbsent(
      @Param("id") UUID id,
      @Param("idempotencyKey") UUID idempotencyKey,
      @Param("userName") String userName,
      @Param("answer") String answer,
      @Param("createdAt") Instant createdAt,
      @Param("expiresAt") Instant expiresAt);

  @Modifying(clearAutomatically = true)
  @Query("delete from Sheet s where s.id = :id")
  void deleteSheet(@Param("id") UUID id);

  @Modifying
  @Query("delete from Sheet s where s.expiresAt <= :now")
  int deleteExpiredAt(@Param("now") Instant now);
}
