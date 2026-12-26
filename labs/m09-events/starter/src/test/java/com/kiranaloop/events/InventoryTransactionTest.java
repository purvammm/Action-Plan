package com.kiranaloop.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.dynamodb.model.Put;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItem;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItemsRequest;
import software.amazon.awssdk.services.dynamodb.model.Update;

/** EXERCISE 5 (InventoryConsumer.transaction): the claim and the counter change travel in one transaction. No network. */
@Disabled("EXERCISE 5: delete this line when the exercise is done")
class InventoryTransactionTest {

  @Test
  void claimsTheOrderAndCountsItInOneTransaction() throws Exception {
    Envelope e = Envelope.parse("""
        {"version":"0","id":"evt-0001","source":"kl.orders","detail-type":"OrderPlaced","time":"2026-12-23T04:45:00Z",
         "detail":%s}""".formatted(OrderPlacedTest.GOOD));
    OrderPlaced o = OrderPlaced.parse(e.detail());
    Instant now = Instant.parse("2026-12-23T04:45:01Z");
    TransactWriteItemsRequest t = InventoryConsumer.transaction("kl-orders", e, o, now);
    List<TransactWriteItem> items = t.transactItems();
    assertEquals(2, items.size(), "one claim and one counter change");

    Put claim = items.get(0).put();
    assertNotNull(claim, "the first write puts the claim");
    assertEquals("kl-orders", claim.tableName());
    assertEquals("IDEMPOTENCY#kl-inventory#OrderPlaced#ORD-2026-000187", claim.item().get("PK").s());
    assertEquals("CONSUMED", claim.item().get("SK").s());
    assertEquals("attribute_not_exists(PK)", claim.conditionExpression());
    assertEquals(Long.toString(now.getEpochSecond() + 35L * 24 * 3600), claim.item().get("expiresAt").n());
    assertEquals("evt-0001", claim.item().get("eventId").s());

    Update day = items.get(1).update();
    assertNotNull(day, "the second write updates the store's day");
    assertEquals("STORE#ST-PUN-0042", day.key().get("PK").s());
    assertEquals("SALESDAY#2026-12-23", day.key().get("SK").s());
    assertEquals("ADD unitsSold :units, orders :one", day.updateExpression());
    assertEquals("6", day.expressionAttributeValues().get(":units").n());
    assertEquals("1", day.expressionAttributeValues().get(":one").n());
  }
}
