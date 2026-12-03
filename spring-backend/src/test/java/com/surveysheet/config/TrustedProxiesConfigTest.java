package com.surveysheet.config;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.surveysheet.exception.StartupException;

class TrustedProxiesConfigTest {

  @Test
  @DisplayName("TRUSTED_PROXIES に読めない値があれば、その値を示して起動を止める")
  void rejectsInvalidValue() {
    assertThatThrownBy(() -> new TrustedProxiesConfig().trustedProxies("10.0.0.1, proxy.local"))
        .isInstanceOf(StartupException.class)
        .hasMessageStartingWith("TRUSTED_PROXIES に、アドレスとして読めない値があります（proxy.local）。");
  }
}
