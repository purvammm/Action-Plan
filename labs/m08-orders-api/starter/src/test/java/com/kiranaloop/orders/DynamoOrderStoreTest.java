package com.kiranaloop.orders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import com.kiranaloop.orders.PlaceOrderService.NewOrder;
import com.kiranaloop.orders.PlaceOrderService.PricedLine;
import java.util.List;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.dynamodb.model.ReturnValuesOnConditionCheckFailure;

/** The transaction that DynamoOrderStore sends, checked without DynamoDB. */
class DynamoOrderStoreTest {
  static final NewOrder ORDER = new NewOrder("ORD-2026-000187", "ST-PUN-0042", "ORDER#2026-12-26#ORD-2026-000187",
      "2026-12-26T10:30:00+05:30", 1420, List.of(new PricedLine("PR-ATTA-5KG", 2, 310), new PricedLine("PR-TOOR-1KG", 5, 160)),
      "st-pun-0042@okaxis", "a1b2c3d4-0042", "9f86d081884c7d65", 1_798_347_000L);

  @Disabled("EXERCISE 2: delete this line when createRequest writes both items")
  @Test
  void writesTheOrderAndTheKeyRecordOnlyIfNeitherExists() {
    var actions = DynamoOrderStore.createRequest("kl-orders", ORDER).transactItems();
    assertEquals(2, actions.size());
    var order = actions.get(0).put();
    assertEquals("STORE#ST-PUN-0042", order.item().get("PK").s());
    assertEquals("ORDER#2026-12-26#ORD-2026-000187", order.item().get("SK").s());
    assertEquals("ORDER#ORD-2026-000187", order.item().get("GSI1PK").s());
    assertEquals("PLACED", order.item().get("status").s());
    assertEquals(2, order.item().get("lines").l().size());
    assertEquals("attribute_not_exists(PK)", order.conditionExpression());
    assertNull(order.returnValuesOnConditionCheckFailure());
    var key = actions.get(1).put();
    assertEquals("IDEMPOTENCY#a1b2c3d4-0042", key.item().get("PK").s());
    assertEquals("REQUEST", key.item().get("SK").s());
    assertEquals("ORD-2026-000187", key.item().get("orderId").s());
    assertEquals("1798347000", key.item().get("expiresAt").n());
    assertEquals("attribute_not_exists(PK)", key.conditionExpression());
    assertEquals(ReturnValuesOnConditionCheckFailure.ALL_OLD, key.returnValuesOnConditionCheckFailure());
  }
}
