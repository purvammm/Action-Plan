package com.kiranaloop.data;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;

@Disabled("EXERCISE 2: delete this line once KlOrders.stock writes the sparse GSI2 keys; the sample data needs it")
class SampleDataTest {
  private static final SampleData DATA = new SampleData();

  @Test
  void exactlyTenThousandItemsWithUniqueKeys() {
    assertEquals(10_000, DATA.items().size());
    Set<String> keys = new HashSet<>();
    for (Map<String, AttributeValue> i : DATA.items()) {
      assertTrue(keys.add(i.get("PK").s() + "|" + i.get("SK").s()), "duplicate key " + i.get("PK").s() + " " + i.get("SK").s());
    }
  }

  @Test
  void fiftyStoresEachWithAProfileFortyStockItemsAndOneHundredFiftyNineOrders() {
    Map<String, Long> byType = DATA.items().stream().collect(Collectors.groupingBy(i -> i.get("type").s(), Collectors.counting()));
    assertEquals(Map.of("STORE", 50L, "STOCK", 2_000L, "ORDER", 7_950L), byType);
    Map<String, Long> ordersPerStore = DATA.orders().stream().collect(Collectors.groupingBy(KlOrders.Order::storeId, Collectors.counting()));
    assertEquals(50, ordersPerStore.size());
    ordersPerStore.values().forEach(n -> assertEquals(159L, n));
  }

  @Test
  void ordersArePlacedBetweenTheFirstAndTheTwentyThirdOfDecember() {
    for (KlOrders.Order o : DATA.orders()) {
      assertTrue(o.date().compareTo("2026-12-01") >= 0 && o.date().compareTo("2026-12-23") <= 0, o.date());
    }
  }

  @Test
  void sharmaKiranaStoresKeepsTheValuesOfLessonSevenSeven() {
    Map<String, Integer> qty = DATA.items().stream()
        .filter(i -> i.get("PK").s().equals("STORE#ST-PUN-0042") && i.get("SK").s().startsWith("STOCK#"))
        .collect(Collectors.toMap(i -> i.get("SK").s().substring(6), i -> Integer.parseInt(i.get("qty").n())));
    assertEquals(34, qty.get("PR-ATTA-5KG"));
    assertEquals(2, qty.get("PR-GHEE-500ML"));
    assertEquals(40, qty.get("PR-RICE-10KG"));
    assertEquals(3, qty.get("PR-TOOR-1KG"));
    KlOrders.Order o187 = DATA.orders().stream().filter(o -> o.orderId().equals("ORD-2026-000187")).findFirst().orElseThrow();
    assertEquals("ST-PUN-0042", o187.storeId());
    assertEquals("2026-12-23", o187.date());
    assertEquals(4_860, o187.totalInr());
  }

  @Test
  void everyItemCostsOneWriteUnit() {
    int largest = DATA.items().stream().mapToInt(KlOrders::sizeBytes).max().orElseThrow();
    assertTrue(largest < 1024, "largest item is " + largest + " bytes");
  }

  @Test
  void theDataIsTheSameOnEveryRun() {
    assertEquals(DATA.items(), new SampleData().items());
  }
}
