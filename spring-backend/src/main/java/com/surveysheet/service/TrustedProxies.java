package com.surveysheet.service;

import java.net.InetAddress;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * 管理者が指定した、信頼するプロキシのアドレスの一覧。
 * 接続元が信頼するプロキシのときだけ、X-Forwarded-For から利用者のアドレスを読む
 */
public final class TrustedProxies {

  private final List<Range> ranges;

  private TrustedProxies(List<Range> ranges) {
    this.ranges = ranges;
  }

  /**
   * アドレスか、アドレスの範囲（172.18.0.0/16 の形）を、カンマで区切った値を読む。空なら、どれも信頼しない。
   * 読めない値があれば、その値を文に入れた IllegalArgumentException を投げる
   */
  public static TrustedProxies parse(String value) {
    List<Range> ranges = new ArrayList<>();
    for (String entry : value.split(",")) {
      String trimmed = entry.trim();
      if (!trimmed.isEmpty()) {
        ranges.add(Range.parse(trimmed));
      }
    }
    return new TrustedProxies(List.copyOf(ranges));
  }

  /**
   * X-Forwarded-For は、プロキシを通るたびに右へアドレスが足される。
   * 左側は利用者が自由に書けるので、右から読み、信頼するプロキシを飛ばした最初のアドレスを利用者とする
   */
  public String clientAddress(String remoteAddress, List<String> forwardedFor) {
    if (!isTrusted(remoteAddress)) {
      return remoteAddress;
    }
    List<String> chain = forwardedFor.stream()
        .flatMap(header -> Arrays.stream(header.split(",")))
        .map(String::trim)
        .filter(address -> !address.isEmpty())
        .toList();
    String client = remoteAddress;
    for (int i = chain.size() - 1; i >= 0; i--) {
      client = chain.get(i);
      if (!isTrusted(client)) {
        return client;
      }
    }
    return client;
  }

  private boolean isTrusted(String address) {
    byte[] bytes;
    try {
      bytes = InetAddress.ofLiteral(address).getAddress();
    } catch (IllegalArgumentException e) {
      return false;
    }
    return ranges.stream().anyMatch(range -> range.contains(bytes));
  }

  private record Range(byte[] network, int prefix) {

    static Range parse(String entry) {
      String[] parts = entry.split("/", -1);
      if (parts.length > 2) {
        throw new IllegalArgumentException(entry);
      }
      byte[] network;
      try {
        network = InetAddress.ofLiteral(parts[0]).getAddress();
      } catch (IllegalArgumentException e) {
        throw new IllegalArgumentException(entry, e);
      }
      int bits = network.length * 8;
      if (parts.length == 1) {
        return new Range(network, bits);
      }
      try {
        int prefix = Integer.parseInt(parts[1]);
        if (prefix >= 0 && prefix <= bits) {
          return new Range(network, prefix);
        }
      } catch (NumberFormatException e) {
        // 下の例外にまとめる
      }
      throw new IllegalArgumentException(entry);
    }

    boolean contains(byte[] address) {
      if (address.length != network.length) {
        return false;
      }
      int full = prefix / 8;
      for (int i = 0; i < full; i++) {
        if (address[i] != network[i]) {
          return false;
        }
      }
      int rest = prefix % 8;
      if (rest == 0) {
        return true;
      }
      int mask = (0xFF << (8 - rest)) & 0xFF;
      return (address[full] & mask) == (network[full] & mask);
    }
  }
}
