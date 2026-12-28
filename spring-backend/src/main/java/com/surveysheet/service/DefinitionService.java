package com.surveysheet.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.surveysheet.service.definition.Definition;
import com.surveysheet.service.definition.DefinitionLoader;

import lombok.Getter;
import lombok.extern.slf4j.Slf4j;

/** 起動時に定義ファイルを読み込んで検証し、結果をメモリに保持する。変更は再起動で反映する */
@Slf4j
@Service
public class DefinitionService {

  @Getter
  private final Definition definition;

  public DefinitionService(@Value("${survey.dir:}") String surveyDir) {
    this.definition = new DefinitionLoader().loadFrom(surveyDir);
    log.info("定義ファイルを読み込みました（{}、バージョン {}）", surveyDir, definition.version());
  }
}
