package com.kiranaloop.data;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;

class KlOrdersTest {
  private static final KlOrders.Product ATTA = SampleData.product("PR-ATTA-5KG");   // reorder at 12

  @Test
  void orderItemHasTheTableKeysAndTheGsi1Keys() {
    var order = new KlOrders.Order("ORD-2026-000187", "ST-PUN-0042", "2026-12-23", "2026-12-23T18:42:10+05:30", "PLACED",
        List.of(new KlOrders.Line("PR-ATTA-5KG", 10, 265), new KlOrders.Line("PR-GHEE-500ML", 2, 280)));
    Map<String, AttributeValue> item = KlOrders.order(order);
    assertEquals("STORE#ST-PUN-0042", item.get("PK").s());
    assertEquals("ORDER#2026-12-23#ORD-2026-000187", item.get("SK").s());
    assertEquals("ORDER#ORD-2026-000187", item.get("GSI1PK").s());
    assertEquals("ORDER", item.get("GSI1SK").s());
    assertEquals("3210", item.get("totalInr").n());
    assertFalse(item.containsKey("GSI2PK"), "orders never enter the low-stock index");
  }

  @Disabled("EXERCISE 2: delete this line once KlOrders.stock writes the sparse GSI2 keys")
  @Test
  void stockBelowItsReorderLevelEntersTheSparseIndex() {
    Map<String, AttributeValue> item = KlOrders.stock("ST-PUN-0042", ATTA, 11);
    assertEquals("STOCK#PR-ATTA-5KG", item.get("SK").s());
    assertEquals("LOWSTOCK#ST-PUN-0042", item.get("GSI2PK").s());
    assertEquals("STOCK#PR-ATTA-5KG", item.get("GSI2SK").s());
  }

  @Disabled("EXERCISE 2: delete this line once KlOrders.stock writes the sparse GSI2 keys")
  @Test
  void stockAtOrAboveItsReorderLevelStaysOutOfTheSparseIndex() {
    for (int qty : new int[] {12, 34, 100}) {
      Map<String, AttributeValue> item = KlOrders.stock("ST-PUN-0042", ATTA, qty);
      assertFalse(item.containsKey("GSI2PK"), "qty " + qty + " is not low");
      assertFalse(item.containsKey("GSI2SK"), "qty " + qty + " is not low");
    }
  }

  @Disabled("EXERCISE 2: delete this line once KlOrders.stock writes the sparse GSI2 keys")
  @Test
  void emptyStockIsLow() {
    assertTrue(KlOrders.stock("ST-HYD-0015", ATTA, 0).containsKey("GSI2PK"));
  }

  @Test
  void itemSizeCountsNamesAndValues() {
    Map<String, AttributeValue> item = KlOrders.key("STORE#ST-PUN-0042", "PROFILE");
    assertEquals("PK".length() + "STORE#ST-PUN-0042".length() + "SK".length() + "PROFILE".length(), KlOrders.sizeBytes(item));
  }
}
