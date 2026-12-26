package com.kiranaloop.events;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

class AnalyticsRowTest {

  @Test
  void aRowIsOneJsonLineWithTheFieldsQueriesUse() throws Exception {
    Envelope e = Envelope.parse("""
        {"id":"evt-0002","detail-type":"OrderPlaced","source":"kl.orders","time":"2026-12-23T04:47:30Z",
         "detail":{"orderId":"ORD-2026-000188","storeId":"ST-HYD-0115","items":[{"productId":"PR-TOOR-1KG","qty":10}],
                   "totalInr":1650,"placedAt":"2026-12-23T10:17:30+05:30"}}""");
    String line = AnalyticsConsumer.row(e);
    assertTrue(line.endsWith("\n"), "Firehose joins records as sent, so each row ends with a newline");
    assertEquals(1, line.split("\n").length);
    JsonNode row = Envelope.JSON.readTree(line);
    assertEquals("evt-0002", row.get("eventId").asText());
    assertEquals("2026-12-23T04:47:30Z", row.get("eventTime").asText());
    assertEquals("OrderPlaced", row.get("type").asText());
    assertEquals("HYD", row.get("city").asText());
    assertEquals(1650, row.get("totalInr").asInt());
    assertEquals(10, row.at("/detail/items/0/qty").asInt());
    assertFalse(row.has("replayName"));
  }

  @Test
  void keepsOddEventsAndMarksReplays() throws Exception {
    Envelope e = Envelope.parse("""
        {"id":"evt-0009","detail-type":"OrderPlaced","time":"2026-12-23T05:01:00Z","replay-name":"kl-analytics-fix-1",
         "detail":{"orderId":"ORD-2026-000199","storeId":"ST-BLR-0310","productId":"PR-OIL-1L","qty":6}}""");
    JsonNode row = Envelope.JSON.readTree(AnalyticsConsumer.row(e));
    assertEquals("kl-analytics-fix-1", row.get("replayName").asText());
    assertTrue(row.get("totalInr").isNull(), "missing fields are null, not left out");
    assertEquals("PR-OIL-1L", row.at("/detail/productId").asText());
  }
}
