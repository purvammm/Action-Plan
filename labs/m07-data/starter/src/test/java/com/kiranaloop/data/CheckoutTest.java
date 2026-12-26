package com.kiranaloop.data;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.dynamodb.model.CancellationReason;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItem;

@Disabled("EXERCISE 4: delete this line once OversellTest.checkout and OversellTest.classify are written")
class CheckoutTest {
  private static List<CancellationReason> reasons(String order, String stock) {
    return List.of(CancellationReason.builder().code(order).build(), CancellationReason.builder().code(stock).build());
  }

  @Test
  void theOrderIsPutOnlyIfItDoesNotExist() {
    TransactWriteItem put = OversellTest.checkout(KlOrders.TABLE, "ORD-2026-200001").get(0);
    assertEquals("attribute_not_exists(PK)", put.put().conditionExpression());
    assertEquals("ORDER#2026-12-24#ORD-2026-200001", put.put().item().get("SK").s());
  }

  @Test
  void aBagIsTakenOnlyIfOneIsLeft() {
    TransactWriteItem update = OversellTest.checkout(KlOrders.TABLE, "ORD-2026-200001").get(1);
    assertEquals("SET qty = qty - :one", update.update().updateExpression());
    assertEquals("qty >= :one", update.update().conditionExpression());
    assertEquals("1", update.update().expressionAttributeValues().get(":one").n());
    assertEquals("STOCK#PR-ATTA-5KG", update.update().key().get("SK").s());
  }

  @Test
  void aFailedStockConditionMeansSoldOut() {
    assertEquals(OversellTest.Outcome.SOLD_OUT, OversellTest.classify(reasons("None", "ConditionalCheckFailed")));
  }

  @Test
  void aFailedOrderConditionMeansOurEarlierAttemptWentThrough() {
    assertEquals(OversellTest.Outcome.ALREADY_PLACED, OversellTest.classify(reasons("ConditionalCheckFailed", "None")));
  }

  @Test
  void aConflictOrThrottlingIsWorthAnotherTry() {
    assertEquals(OversellTest.Outcome.RETRY, OversellTest.classify(reasons("None", "TransactionConflict")));
    assertEquals(OversellTest.Outcome.RETRY, OversellTest.classify(reasons("TransactionConflict", "None")));
    assertEquals(OversellTest.Outcome.RETRY, OversellTest.classify(reasons("None", "ThrottlingError")));
  }

  @Test
  void anUnexpectedReasonIsNotSilentlyRetried() {
    assertThrows(IllegalStateException.class, () -> OversellTest.classify(reasons("ValidationError", "None")));
  }

  @Test
  void theReportFindsAnOversell() {
    var ok = new OversellTest.Report(true, 200, 100, 85, 15, 0, 37, 0, 100, 230, 500, 900);
    var oversold = new OversellTest.Report(false, 200, 200, 0, 0, 0, 0, 81, 200, 200, 800, 900);
    assertEquals(true, ok.noOversell());
    assertEquals(false, oversold.noOversell());
  }
}
