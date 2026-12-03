package com.surveysheet.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.surveysheet.exception.StartupException;
import com.surveysheet.service.TrustedProxies;

@Configuration
public class TrustedProxiesConfig {

  @Bean
  TrustedProxies trustedProxies(@Value("${app.trusted-proxies:}") String value) {
    try {
      return TrustedProxies.parse(value);
    } catch (IllegalArgumentException e) {
      throw new StartupException("TRUSTED_PROXIES に、アドレスとして読めない値があります（" + e.getMessage()
          + "）。「10.0.0.5」や「172.18.0.0/16」の形で、カンマで区切って書いてください。");
    }
  }
}
