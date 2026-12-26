package com.kiranaloop.data;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.BatchWriteItemRequest;
import software.amazon.awssdk.services.dynamodb.model.BatchWriteItemResponse;
import software.amazon.awssdk.services.dynamodb.model.WriteRequest;

@Disabled("EXERCISE 3: delete this line once BatchWriter.writeBatch resends UnprocessedItems with backoff")
class BatchWriterTest {
  /** A stand-in for DynamoDB that leaves the last `unprocessed` requests of each of the first `throttledCalls` calls unwritten. */
  static final class ThrottledTable implements DynamoDbClient {
    final List<Integer> callSizes = new ArrayList<>();
    final List<WriteRequest> written = new ArrayList<>();
    int throttledCalls;
    final int unprocessed;

    ThrottledTable(int throttledCalls, int unprocessed) {
      this.throttledCalls = throttledCalls;
      this.unprocessed = unprocessed;
    }

    @Override
    public BatchWriteItemResponse batchWriteItem(BatchWriteItemRequest request) {
      List<WriteRequest> sent = request.requestItems().get(KlOrders.TABLE);
      callSizes.add(sent.size());
      int keep = throttledCalls-- > 0 ? Math.min(unprocessed, sent.size()) : 0;
      written.addAll(sent.subList(0, sent.size() - keep));
      var b = BatchWriteItemResponse.builder();
      if (keep > 0) {
        b.unprocessedItems(Map.of(KlOrders.TABLE, new ArrayList<>(sent.subList(sent.size() - keep, sent.size()))));
      } else {
        b.unprocessedItems(Map.of());
      }
      return b.build();
    }

    @Override
    public String serviceName() {
      return "dynamodb";
    }

    @Override
    public void close() {}
  }

  private static List<Map<String, AttributeValue>> items(int n) {
    List<Map<String, AttributeValue>> items = new ArrayList<>();
    for (int i = 0; i < n; i++) {
      items.add(KlOrders.key("STORE#ST-PUN-0042", String.format("ORDER#2026-12-23#ORD-2026-%06d", i)));
    }
    return items;
  }

  private static Backoff noWait(List<Long> waits) {
    return new Backoff(25, 2000, new Random(7), waits::add);
  }

  @Test
  void sendsAtMostTwentyFiveRequestsPerCall() {
    ThrottledTable t = new ThrottledTable(0, 0);
    BatchWriter.Stats s = new BatchWriter(t, KlOrders.TABLE, noWait(new ArrayList<>()), 8).putAll(items(60));
    assertEquals(List.of(25, 25, 10), t.callSizes);
    assertEquals(60, s.requests());
    assertEquals(3, s.calls());
    assertEquals(0, s.resent());
  }

  @Test
  void resendsUnprocessedItemsUntilEveryItemIsWritten() {
    ThrottledTable t = new ThrottledTable(3, 10);   // the first three calls each leave 10 requests unprocessed
    List<Long> waits = new ArrayList<>();
    BatchWriter.Stats s = new BatchWriter(t, KlOrders.TABLE, noWait(waits), 8).putAll(items(25));
    assertEquals(List.of(25, 10, 10, 10), t.callSizes, "the resends carry only the unprocessed requests");
    assertEquals(25, t.written.size());
    assertEquals(30, s.resent());
    assertEquals(3, waits.size(), "one backoff before each resend");
  }

  @Test
  void givesUpAfterMaxAttemptsInsteadOfLoopingForever() {
    ThrottledTable t = new ThrottledTable(Integer.MAX_VALUE, 5);
    BatchWriter w = new BatchWriter(t, KlOrders.TABLE, noWait(new ArrayList<>()), 4);
    IllegalStateException e = assertThrows(IllegalStateException.class, () -> w.putAll(items(25)));
    assertTrue(e.getMessage().contains("after 4 calls"), e.getMessage());
    assertEquals(4, t.callSizes.size());
  }

  @Test
  void backoffGrowsAndStaysUnderItsCap() {
    Backoff b = new Backoff(25, 2000, new Random(1), ms -> { });
    assertEquals(25, b.ceilingMillis(0));
    assertEquals(50, b.ceilingMillis(1));
    assertEquals(800, b.ceilingMillis(5));
    assertEquals(2000, b.ceilingMillis(10));
    for (int attempt = 0; attempt < 12; attempt++) {
      long d = b.delayMillis(attempt);
      assertTrue(d >= 0 && d <= b.ceilingMillis(attempt), "attempt " + attempt + " waited " + d);
    }
  }
}
