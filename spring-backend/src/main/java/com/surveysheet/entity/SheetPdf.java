package com.surveysheet.entity;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.Immutable;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 完成したシートの PDF。行の追加は SheetPdfRepository.insertIfAbsent で行う */
@Entity
@Immutable
@Table(name = "sheet_pdfs")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SheetPdf {
  @Id
  private UUID sheetId;

  @Column(nullable = false)
  private byte[] content;

  @Column(nullable = false)
  private Instant createdAt;
}
