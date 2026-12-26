package com.kiranaloop.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;

/** The rules of EXERCISE 4 (OrderPlaced.items) and the other checks that decide which OrderPlaced events inventory refuses. */
@Disabled("EXERCISE 4: delete this line when the exercise is done")
class OrderPlacedTest {

  static JsonNode detail(String json) throws Exception {
    return Envelope.JSON.readTree(json);
  }

  static final String GOOD = """
      {"orderId":"ORD-2026-000187","storeId":"ST-PUN-0042","totalInr":1390,"placedAt":"2026-12-23T10:15:00+05:30",
       "items":[{"productId":"PR-ATTA-5KG","qty":4},{"productId":"PR-TOOR-1KG","qty":2}]}""";

  @Test
  void readsAGoodOrder() throws Exception {
    OrderPlaced o = OrderPlaced.parse(detail(GOOD));
    assertEquals("ORD-2026-000187", o.orderId());
    assertEquals(2, o.items().size());
    assertEquals(6, o.units());
    assertEquals("2026-12-23", o.day());
  }

  @Test
  void refusesTheOldFormatWithoutItems() throws Exception {
    MalformedEventException e = assertThrows(MalformedEventException.class, () -> OrderPlaced.parse(detail("""
        {"orderId":"ORD-2026-000199","storeId":"ST-BLR-0310","productId":"PR-OIL-1L","qty":6,"totalInr":930,
         "placedAt":"2026-12-23T10:31:00+05:30"}""")));
    assertTrue(e.getMessage().startsWith("items is missing"), e.getMessage());
  }

  @Test
  void refusesAnEmptyItemsList() throws Exception {
    assertThrows(MalformedEventException.class, () -> OrderPlaced.parse(detail(GOOD.replaceFirst("\"items\":\\[.*\\]", "\"items\":[]"))));
  }

  @Test
  void refusesAQuantityThatIsNotAWholeNumberInRange() throws Exception {
    for (String qty : new String[] {"0", "-4", "1001", "\"4\"", "4.5"}) {
      String json = GOOD.replace("\"qty\":4", "\"qty\":" + qty);
      MalformedEventException e = assertThrows(MalformedEventException.class, () -> OrderPlaced.parse(detail(json)), qty);
      assertTrue(e.getMessage().contains("item 1: qty"), e.getMessage());
    }
  }

  @Test
  void refusesAProductIdThatIsNotOne() throws Exception {
    MalformedEventException e = assertThrows(MalformedEventException.class,
        () -> OrderPlaced.parse(detail(GOOD.replace("PR-TOOR-1KG", "toor dal 1kg"))));
    assertTrue(e.getMessage().startsWith("item 2:"), e.getMessage());
  }

  @Test
  void refusesBadIdsTotalsAndTimes() throws Exception {
    assertThrows(MalformedEventException.class, () -> OrderPlaced.parse(detail(GOOD.replace("ORD-2026-000187", "187"))));
    assertThrows(MalformedEventException.class, () -> OrderPlaced.parse(detail(GOOD.replace("ST-PUN-0042", "pune-42"))));
    assertThrows(MalformedEventException.class, () -> OrderPlaced.parse(detail(GOOD.replace("1390", "0"))));
    assertThrows(MalformedEventException.class, () -> OrderPlaced.parse(detail(GOOD.replace("+05:30", ""))));
  }
}
