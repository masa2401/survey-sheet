package com.surveysheet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class TrustedProxiesTest {

  @Test
  @DisplayName("信頼するプロキシが無ければ、ヘッダーを読まずに接続元のアドレスを使う")
  void usesRemoteAddressWithoutTrustedProxies() {
    TrustedProxies proxies = TrustedProxies.parse("");

    assertThat(proxies.clientAddress("203.0.113.5", List.of("198.51.100.1"))).isEqualTo("203.0.113.5");
  }

  @Test
  @DisplayName("接続元が信頼するプロキシなら、X-Forwarded-For を右から読み、利用者が書いた左側は使わない")
  void readsForwardedForFromRight() {
    TrustedProxies proxies = TrustedProxies.parse("10.0.0.0/8");

    assertThat(proxies.clientAddress("10.0.0.2", List.of("1.1.1.1, 203.0.113.5"))).isEqualTo("203.0.113.5");
  }

  @Test
  @DisplayName("信頼するプロキシが続くときは、すべて飛ばす。ヘッダーが複数あっても同じに読む")
  void skipsChainedTrustedProxies() {
    TrustedProxies proxies = TrustedProxies.parse("10.0.0.0/8, 172.18.0.5");

    assertThat(proxies.clientAddress("10.0.0.2", List.of("203.0.113.5, 172.18.0.5"))).isEqualTo("203.0.113.5");
    assertThat(proxies.clientAddress("10.0.0.2", List.of("203.0.113.5", "172.18.0.5"))).isEqualTo("203.0.113.5");
  }

  @Test
  @DisplayName("接続元が信頼するプロキシでなければ、ヘッダーを読まない")
  void ignoresHeaderFromUntrustedRemote() {
    TrustedProxies proxies = TrustedProxies.parse("10.0.0.0/8");

    assertThat(proxies.clientAddress("203.0.113.9", List.of("1.1.1.1"))).isEqualTo("203.0.113.9");
  }

  @Test
  @DisplayName("ヘッダーが無ければ、接続元のアドレスを使う")
  void usesRemoteAddressWithoutHeader() {
    TrustedProxies proxies = TrustedProxies.parse("10.0.0.0/8");

    assertThat(proxies.clientAddress("10.0.0.2", List.of())).isEqualTo("10.0.0.2");
  }

  @Test
  @DisplayName("範囲の境目を、ビットの単位で判定する")
  void matchesPrefixBoundary() {
    TrustedProxies proxies = TrustedProxies.parse("192.168.1.0/25");

    assertThat(proxies.clientAddress("192.168.1.127", List.of("203.0.113.5"))).isEqualTo("203.0.113.5");
    assertThat(proxies.clientAddress("192.168.1.128", List.of("203.0.113.5"))).isEqualTo("192.168.1.128");
  }

  @Test
  @DisplayName("IPv6 のアドレスと範囲を読む")
  void supportsIpv6() {
    TrustedProxies proxies = TrustedProxies.parse("::1, fd00::/8");

    assertThat(proxies.clientAddress("0:0:0:0:0:0:0:1", List.of("2001:db8::5"))).isEqualTo("2001:db8::5");
    assertThat(proxies.clientAddress("fd12::3", List.of("2001:db8::5"))).isEqualTo("2001:db8::5");
  }

  @ParameterizedTest
  @ValueSource(strings = { "abc", "example.com", "10.0.0.0/33", "10.0.0.0/x", "10.0.0.0/8/1" })
  @DisplayName("アドレスとして読めない値は、その値を示して断る")
  void rejectsInvalidEntry(String entry) {
    assertThatThrownBy(() -> TrustedProxies.parse("10.0.0.1, " + entry))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessage(entry);
  }
}
