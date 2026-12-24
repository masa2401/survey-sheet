package com.surveysheet.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.surveysheet.service.definition.AppConfig;
import com.surveysheet.service.definition.AppConfigLoader;

import lombok.Getter;
import lombok.extern.slf4j.Slf4j;

/** 起動時に config.json を読んで検証し、結果をメモリに持つ。変更は再起動で反映する */
@Slf4j
@Service
public class AppConfigService {

  @Getter
  private final AppConfig config;

  public AppConfigService(@Value("${app.config-file:}") String configFile) {
    this.config = new AppConfigLoader().loadFrom(configFile);
    log.info("設定ファイルを読み込みました（{}）", configFile);
  }
}
