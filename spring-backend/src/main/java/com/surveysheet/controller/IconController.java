package com.surveysheet.controller;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.surveysheet.service.IconService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/icons")
@RequiredArgsConstructor
public class IconController {

  private static final MediaType SVG = MediaType.valueOf("image/svg+xml");

  private final IconService iconService;

  // SVG にはスクリプトを含められるため、URL を直接開かれても実行されないようにする
  @GetMapping("/{style}/{fileName}")
  public ResponseEntity<byte[]> get(@PathVariable String style, @PathVariable String fileName) {
    return iconService.read(style, fileName)
        .map(content -> ResponseEntity.ok()
            .contentType(SVG)
            .header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox")
            .header("X-Content-Type-Options", "nosniff")
            .body(content))
        .orElseGet(() -> ResponseEntity.notFound().build());
  }
}
