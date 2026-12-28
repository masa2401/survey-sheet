package com.surveysheet.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.surveysheet.service.IconService;

@WebMvcTest(IconController.class)
class IconControllerTest {

  private static final String SVG = "<svg xmlns=\"http://www.w3.org/2000/svg\"/>";

  @Autowired
  private MockMvc mockMvc;

  @MockitoBean
  private IconService service;

  @Test
  @DisplayName("GET /api/icons/{style}/{fileName} - SVG を、スクリプトの実行を防ぐヘッダー付きで返す")
  void returnsSvg() throws Exception {
    when(service.read("solid", "laptop.svg")).thenReturn(Optional.of(SVG.getBytes(StandardCharsets.UTF_8)));

    mockMvc.perform(get("/api/icons/solid/laptop.svg"))
        .andExpect(status().isOk())
        .andExpect(header().string("Content-Type", "image/svg+xml"))
        .andExpect(header().string("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox"))
        .andExpect(header().string("X-Content-Type-Options", "nosniff"))
        .andExpect(content().string(SVG));
  }

  @Test
  @DisplayName("GET /api/icons/{style}/{fileName} - SVG が無い場合、404 を返す")
  void returnsNotFound() throws Exception {
    when(service.read("solid", "missing.svg")).thenReturn(Optional.empty());

    mockMvc.perform(get("/api/icons/solid/missing.svg"))
        .andExpect(status().isNotFound());
  }
}
