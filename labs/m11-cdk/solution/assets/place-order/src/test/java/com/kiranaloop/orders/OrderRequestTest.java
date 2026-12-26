package com.kiranaloop.orders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;

class OrderRequestTest {
  static final String BODY = "{\"items\":[{\"productId\":\"PR-ATTA-5KG\",\"qty\":2},{\"productId\":\"PR-TOOR-1KG\",\"qty\":5}],"
      + "\"upiVpa\":\"st-pun-0042@okaxis\"}";

  @Test
  void parsesAValidOrder() {
    OrderRequest r = OrderRequest.parse(BODY);
    assertEquals(List.of(new OrderRequest.Line("PR-ATTA-5KG", 2), new OrderRequest.Line("PR-TOOR-1KG", 5)), r.items());
    assertEquals("st-pun-0042@okaxis", r.upiVpa());
  }

  @Test
  void rejectsBadBodiesWithAMessageForTheCaller() {
    assertThrows(IllegalArgumentException.class, () -> OrderRequest.parse("not json"));
    assertThrows(IllegalArgumentException.class, () -> OrderRequest.parse("{\"items\":[],\"upiVpa\":\"a@okaxis\"}"));
    var qty = assertThrows(IllegalArgumentException.class,
        () -> OrderRequest.parse("{\"items\":[{\"productId\":\"PR-ATTA-5KG\",\"qty\":0}],\"upiVpa\":\"ab@okaxis\"}"));
    assertTrue(qty.getMessage().contains("PR-ATTA-5KG"));
    assertThrows(IllegalArgumentException.class,
        () -> OrderRequest.parse("{\"items\":[{\"productId\":\"PR-ATTA-5KG\",\"qty\":1}],\"upiVpa\":\"not-a-vpa\"}"));
  }

  @Test
  void refusesTheSameProductTwiceBecauseOneTransactionCannotTouchAnItemTwice() {
    var e = assertThrows(IllegalArgumentException.class, () -> OrderRequest.parse(
        "{\"items\":[{\"productId\":\"PR-ATTA-5KG\",\"qty\":1},{\"productId\":\"PR-ATTA-5KG\",\"qty\":2}],\"upiVpa\":\"ab@okaxis\"}"));
    assertTrue(e.getMessage().contains("twice"));
  }

  @Test
  void hashIgnoresSpacingAndLineOrderButNotContentOrStore() {
    String reordered = "{ \"upiVpa\": \"st-pun-0042@okaxis\", \"items\": [ {\"qty\": 5, \"productId\": \"PR-TOOR-1KG\"},"
        + " {\"productId\": \"PR-ATTA-5KG\", \"qty\": 2} ] }";
    String base = OrderRequest.parse(BODY).hash("ST-PUN-0042");
    assertEquals(base, OrderRequest.parse(reordered).hash("ST-PUN-0042"));
    assertNotEquals(base, OrderRequest.parse(BODY.replace("\"qty\":2", "\"qty\":3")).hash("ST-PUN-0042"));
    assertNotEquals(base, OrderRequest.parse(BODY).hash("ST-HYD-0019"));
  }
}
