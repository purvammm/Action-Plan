package com.kiranaloop.orders;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.List;
import java.util.regex.Pattern;

/**
 * The body of POST /orders, validated. The store is not in the body: it comes from the verified token
 * (the custom:storeId claim), so nobody can order for another store by editing JSON.
 * An HTTP API has no request validation of its own, so this class is the API's validator.
 */
public record OrderRequest(List<Line> items, String upiVpa) {

  public record Line(String productId, int qty) { }

  static final int MAX_LINES = 20;            // well under the 100 actions of one DynamoDB transaction
  static final int MAX_QTY = 500;
  private static final Pattern PRODUCT = Pattern.compile("PR-[A-Z0-9-]{2,30}");
  private static final Pattern VPA = Pattern.compile("[a-z0-9._-]{2,64}@[a-z]{2,32}");
  private static final ObjectMapper JSON = new ObjectMapper();

  /** Parses and checks a request body; the message of the exception is safe to show to the caller. */
  public static OrderRequest parse(String body) {
    JsonNode root;
    try {
      root = JSON.readTree(body == null ? "" : body);
    } catch (Exception e) {
      throw new IllegalArgumentException("the body is not valid JSON");
    }
    if (root == null || !root.isObject()) {
      throw new IllegalArgumentException("the body must be a JSON object with items and upiVpa");
    }
    JsonNode items = root.path("items");
    if (!items.isArray() || items.isEmpty() || items.size() > MAX_LINES) {
      throw new IllegalArgumentException("items must list 1 to " + MAX_LINES + " products");
    }
    List<Line> lines = new ArrayList<>();
    var seen = new HashSet<String>();
    for (JsonNode item : items) {
      String productId = item.path("productId").asText("");
      JsonNode qty = item.path("qty");
      if (!PRODUCT.matcher(productId).matches()) {
        throw new IllegalArgumentException("productId must look like PR-ATTA-5KG");
      }
      if (!qty.isInt() || qty.asInt() < 1 || qty.asInt() > MAX_QTY) {
        throw new IllegalArgumentException("qty of " + productId + " must be a whole number from 1 to " + MAX_QTY);
      }
      if (!seen.add(productId)) {   // one transaction cannot touch the same stock item twice
        throw new IllegalArgumentException(productId + " appears twice: send one line per product");
      }
      lines.add(new Line(productId, qty.asInt()));
    }
    String vpa = root.path("upiVpa").asText("");
    if (!VPA.matcher(vpa).matches()) {
      throw new IllegalArgumentException("upiVpa must be a UPI ID such as st-pun-0042@okaxis");
    }
    return new OrderRequest(List.copyOf(lines), vpa);
  }

  public List<String> productIds() {
    return items.stream().map(Line::productId).toList();
  }

  /**
   * SHA-256 of the store and the parsed request, not of the raw body: a client that sends the same order again
   * with different spacing or key order still matches, while any change to a line, the payer or the store does not.
   */
  public String hash(String storeId) {
    var canonical = new StringBuilder(storeId).append('|').append(upiVpa);
    items.stream().sorted((a, b) -> a.productId().compareTo(b.productId()))
        .forEach(l -> canonical.append('|').append(l.productId()).append('=').append(l.qty()));
    try {
      byte[] digest = MessageDigest.getInstance("SHA-256").digest(canonical.toString().getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
