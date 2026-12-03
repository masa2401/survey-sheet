package com.surveysheet.entity;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.surveysheet.service.sheet.Answer;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 保存したシート。行の追加は SheetRepository.insertIfAbsent で行い、保存した後は変えない */
@Entity
@Immutable
@Table(name = "sheets")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Sheet {
  @Id
  private UUID id;

  @Column(nullable = false)
  private UUID idempotencyKey;

  @Column(nullable = false)
  private String userName;

  @JdbcTypeCode(SqlTypes.JSON)
  @Column(nullable = false)
  private Answer answer;

  @Column(nullable = false)
  private Instant createdAt;

  @Column(nullable = false)
  private Instant expiresAt;

  public boolean isExpiredAt(Instant now) {
    return !expiresAt.isAfter(now);
  }
}
