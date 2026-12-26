package com.kiranaloop.data;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;

/**
 * The kl-orders single-table design of lessons 7.5 to 7.8 (contract section 15): key formats, the item shapes and
 * the sparse low-stock rule. One table, keys PK and SK:
 *
 * <pre>
 *   store profile  PK = STORE#ST-PUN-0042   SK = PROFILE
 *   order          PK = STORE#ST-PUN-0042   SK = ORDER#2026-12-23#ORD-2026-000187
 *                  GSI1PK = ORDER#ORD-2026-000187   GSI1SK = ORDER            (GSI1: an order by its ID)
 *   stock item     PK = STORE#ST-PUN-0042   SK = STOCK#PR-ATTA-5KG   qty, reorderLevel
 *                  GSI2PK = LOWSTOCK#ST-PUN-0042   GSI2SK = STOCK#PR-ATTA-5KG  (GSI2, sparse: only while qty &lt; reorderLevel)
 * </pre>
 */
public final class KlOrders {
  public static final String TABLE = "kl-orders";
  public static final String GSI1 = "GSI1";
  public static final String GSI2 = "GSI2";

  /** A kirana store: one PROFILE item. */
  public record Store(String id, String name, String owner, String area, String city, String plan) {}

  /** A product as KiranaLoop sells it; reorderLevel is where the store wants to restock. */
  public record Product(String id, String name, String unit, int priceInr, int reorderLevel) {}

  /** One line of an order. */
  public record Line(String productId, int qty, int priceInr) {}

  /** An order of one store; date is yyyy-mm-dd and placedAt an ISO time in IST. */
  public record Order(String orderId, String storeId, String date, String placedAt, String status, List<Line> lines) {
    public int totalInr() {
      return lines.stream().mapToInt(l -> l.qty() * l.priceInr()).sum();
    }
  }

  private KlOrders() {}

  public static String storePk(String storeId) {
    return "STORE#" + storeId;
  }

  public static String orderSk(String date, String orderId) {
    return "ORDER#" + date + "#" + orderId;
  }

  public static String stockSk(String productId) {
    return "STOCK#" + productId;
  }

  public static String lowStockPk(String storeId) {
    return "LOWSTOCK#" + storeId;
  }

  /** The primary key of an item. */
  public static Map<String, AttributeValue> key(String pk, String sk) {
    return Map.of("PK", s(pk), "SK", s(sk));
  }

  /** True while a stock item belongs in the sparse index GSI2. */
  public static boolean isLow(int qty, int reorderLevel) {
    return qty < reorderLevel;
  }

  public static Map<String, AttributeValue> storeProfile(Store st) {
    Map<String, AttributeValue> item = new HashMap<>(key(storePk(st.id()), "PROFILE"));
    item.put("type", s("STORE"));
    item.put("storeName", s(st.name()));
    item.put("ownerName", s(st.owner()));
    item.put("area", s(st.area()));
    item.put("city", s(st.city()));
    item.put("plan", s(st.plan()));
    return item;
  }

  public static Map<String, AttributeValue> order(Order o) {
    Map<String, AttributeValue> item = new HashMap<>(key(storePk(o.storeId()), orderSk(o.date(), o.orderId())));
    item.put("type", s("ORDER"));
    item.put("GSI1PK", s("ORDER#" + o.orderId()));
    item.put("GSI1SK", s("ORDER"));
    item.put("orderId", s(o.orderId()));
    item.put("storeId", s(o.storeId()));
    item.put("status", s(o.status()));
    item.put("totalInr", n(o.totalInr()));
    item.put("placedAt", s(o.placedAt()));
    item.put("lines", AttributeValue.fromL(o.lines().stream().map(l -> AttributeValue.fromM(Map.of(
        "productId", s(l.productId()), "qty", n(l.qty()), "priceInr", n(l.priceInr())))).toList()));
    return item;
  }

  /**
   * A stock item. It carries GSI2PK and GSI2SK only while qty is below the reorder level, so GSI2 holds the low
   * items and nothing else (lesson 7.7): the reorder list is a small Query, and updates to well-stocked items never
   * write to GSI2.
   */
  public static Map<String, AttributeValue> stock(String storeId, Product p, int qty) {
    Map<String, AttributeValue> item = new HashMap<>(key(storePk(storeId), stockSk(p.id())));
    item.put("type", s("STOCK"));
    item.put("productName", s(p.name()));
    item.put("unit", s(p.unit()));
    item.put("qty", n(qty));
    item.put("reorderLevel", n(p.reorderLevel()));
    // EXERCISE 2: make GSI2 sparse. While qty is below the reorder level (isLow), the item must carry
    //   GSI2PK = LOWSTOCK#<storeId> (lowStockPk) and GSI2SK = STOCK#<productId> (stockSk); otherwise it must carry
    //   neither attribute, so that it is not in GSI2 at all (lesson 7.7). Then delete the throw below, and the
    //   @Disabled lines in KlOrdersTest and SampleDataTest.
    throw new UnsupportedOperationException("EXERCISE 2 is not done: KlOrders.stock does not write the sparse GSI2 keys yet");
  }

  /** The size DynamoDB counts for an item: UTF-8 bytes of every attribute name and value (simplified for N and L). */
  public static int sizeBytes(Map<String, AttributeValue> item) {
    int bytes = 0;
    for (Map.Entry<String, AttributeValue> e : item.entrySet()) {
      bytes += utf8(e.getKey()) + sizeOf(e.getValue());
    }
    return bytes;
  }

  private static int sizeOf(AttributeValue v) {
    if (v.s() != null) {
      return utf8(v.s());
    }
    if (v.n() != null) {
      return (v.n().replace("-", "").replace(".", "").length() + 1) / 2 + 1;   // about one byte per two digits, plus one
    }
    if (v.hasL()) {
      return 3 + v.l().stream().mapToInt(x -> 1 + sizeOf(x)).sum();
    }
    if (v.hasM()) {
      return 3 + v.m().entrySet().stream().mapToInt(x -> 1 + utf8(x.getKey()) + sizeOf(x.getValue())).sum();
    }
    return 1;
  }

  private static int utf8(String text) {
    return text.getBytes(java.nio.charset.StandardCharsets.UTF_8).length;
  }

  static AttributeValue s(String v) {
    return AttributeValue.fromS(v);
  }

  static AttributeValue n(long v) {
    return AttributeValue.fromN(Long.toString(v));
  }
}
