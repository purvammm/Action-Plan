package com.kiranaloop.data;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.dynamodb.model.ReturnConsumedCapacity;

class AccessPatternsTest {
  private final List<AccessPatterns.Pattern> six =
      new AccessPatterns(null, KlOrders.TABLE).patterns("ST-PUN-0042", "ORD-2026-000187", "PR-ATTA-5KG");

  @Test
  void sixPatternsFourQueriesTwoGetItemsAndNoScan() {
    assertEquals(6, six.size());
    assertEquals(List.of("GetItem", "Query", "Query", "Query", "GetItem", "Query"),
        six.stream().map(AccessPatterns.Pattern::operation).toList());
  }

  @Test
  void everyRequestAsksForConsumedCapacityPerIndex() {
    for (AccessPatterns.Pattern p : six) {
      ReturnConsumedCapacity rcc = p.get() != null ? p.get().returnConsumedCapacity() : p.query().returnConsumedCapacity();
      assertEquals(ReturnConsumedCapacity.INDEXES, rcc, "pattern " + p.number());
    }
  }

  @Test
  void ordersByDateUseTheSortKeyRangeNewestFirst() {
    var q = six.get(1).query();
    assertEquals("PK = :pk AND SK BETWEEN :from AND :to", q.keyConditionExpression());
    assertEquals("STORE#ST-PUN-0042", q.expressionAttributeValues().get(":pk").s());
    assertEquals("ORDER#2026-12-01", q.expressionAttributeValues().get(":from").s());
    assertEquals("ORDER#2026-12-23~", q.expressionAttributeValues().get(":to").s());
    assertFalse(q.scanIndexForward());
    assertNull(q.indexName());
    assertNull(q.filterExpression(), "a filter would not make the Query cheaper");
  }

  @Test
  void orderByIdAndLowStockUseTheirIndexes() {
    var byId = six.get(2).query();
    assertEquals(KlOrders.GSI1, byId.indexName());
    assertEquals("ORDER#ORD-2026-000187", byId.expressionAttributeValues().get(":id").s());
    var low = six.get(5).query();
    assertEquals(KlOrders.GSI2, low.indexName());
    assertEquals("LOWSTOCK#ST-PUN-0042", low.expressionAttributeValues().get(":p").s());
    assertNull(low.consistentRead(), "a GSI cannot serve strongly consistent reads");
  }

  @Test
  void onlyTheStockCheckBeforeReservingIsStronglyConsistent() {
    assertTrue(six.get(4).get().consistentRead());
    assertNull(six.get(0).get().consistentRead());
    assertEquals("STOCK#PR-ATTA-5KG", six.get(4).get().key().get("SK").s());
  }
}
