package com.surveysheet.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.surveysheet.dto.response.DefinitionResponse;
import com.surveysheet.service.AppConfigService;
import com.surveysheet.service.DefinitionService;
import com.surveysheet.service.IconService;

import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/survey")
@RequiredArgsConstructor
public class DefinitionController {
  private final DefinitionService definitionService;
  private final IconService iconService;
  private final AppConfigService appConfigService;

  @GetMapping
  public DefinitionResponse get() {
    return DefinitionResponse.of(definitionService.getDefinition(), iconService.getUrls(),
        appConfigService.getConfig().userNameMaxLength());
  }
}
