package com.surveysheet.repository;

import java.time.Instant;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import com.surveysheet.entity.SheetPdf;

public interface SheetPdfRepository extends JpaRepository<SheetPdf, UUID> {

  /** 同じシートの PDF がすでにあれば何もしない */
  @Transactional
  @Modifying
  @Query(nativeQuery = true, value = """
      insert into sheet_pdfs (sheet_id, content, created_at)
      values (:sheetId, :content, :createdAt)
      on conflict (sheet_id) do nothing
      """)
  int insertIfAbsent(
      @Param("sheetId") UUID sheetId,
      @Param("content") byte[] content,
      @Param("createdAt") Instant createdAt);
}
