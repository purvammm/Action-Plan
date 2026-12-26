package com.kiranaloop.orders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;

/** The log line and the Embedded Metric Format document of kl-place-order, checked key by key. */
class OrderTelemetryTest {
  private static final ObjectMapper JSON = new ObjectMapper();
  private static final Instant NOW = Instant.parse("2026-12-26T13:10:42.123Z");
  private static final String HEADER = "Root=1-6b30213c-0123456789abcdef01234561;Parent=53995c3f42cd8ad8;Sampled=1";
  private static final OrderTelemetry.Request POST = new OrderTelemetry.Request("POST /orders", "ST-PUN-0042",
      "8c1d6f0e-4b2a-4c5e-9d7f-1a2b3c4d5e6f", "GPTnqw5VDmcOVQ4=", HEADER, "0a1b2c3d");

  private static PlaceOrderService.Reply placed(boolean replayed) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("orderId", "ORD-2026-000187");
    body.put("status", "PLACED");
    body.put("totalInr", 1100);
    body.put("placedAt", "2026-12-26T18:40:42+05:30");
    return new PlaceOrderService.Reply(201, body, replayed);
  }

  private static JsonNode parse(com.fasterxml.jackson.databind.node.ObjectNode line) throws Exception {
    return JSON.readTree(OrderTelemetry.toJson(line));   // what CloudWatch Logs receives: one line of JSON
  }

  @Test
  void traceIdIsTheRootOfTheHeader() {
    assertEquals("1-6b30213c-0123456789abcdef01234561", OrderTelemetry.traceId(HEADER));
    assertEquals("1-6b30213c-0123456789abcdef01234561", OrderTelemetry.traceId("Sampled=1;Root=1-6b30213c-0123456789abcdef01234561"));
    assertEquals("", OrderTelemetry.traceId(null));
    assertEquals("", OrderTelemetry.traceId("Parent=53995c3f42cd8ad8"));
  }

  @Test
  void cityComesFromTheStoreIdAndHasFewValues() {
    assertEquals("Pune", OrderTelemetry.cityOf("ST-PUN-0042"));
    assertEquals("Hyderabad", OrderTelemetry.cityOf("ST-HYD-0007"));
    assertEquals("Bengaluru", OrderTelemetry.cityOf("ST-BLR-0113"));
    assertEquals("Other", OrderTelemetry.cityOf("ST-CHN-0001"));
    assertEquals("Unknown", OrderTelemetry.cityOf(null));
  }

  @Test
  void everyLineCarriesTheOrderAndTheTrace() throws Exception {
    JsonNode line = parse(OrderTelemetry.line(NOW, POST, placed(false), 142));
    assertEquals("2026-12-26T13:10:42.123Z", line.get("timestamp").asText());
    assertEquals("INFO", line.get("level").asText());
    assertEquals("order placed", line.get("message").asText());
    assertEquals("ORD-2026-000187", line.get("orderId").asText());
    assertEquals("1-6b30213c-0123456789abcdef01234561", line.get("traceId").asText());
    assertEquals("GPTnqw5VDmcOVQ4=", line.get("apiRequestId").asText());
    assertEquals(201, line.get("status").asInt());
    assertEquals(142, line.get("latencyMs").asLong());
  }

  @Test
  @Disabled("EXERCISE 1: delete this line once OrderTelemetry.addOrderMetrics writes the EMF directive")
  void aNewOrderIsAnEmbeddedMetricFormatDocument() throws Exception {
    JsonNode line = parse(OrderTelemetry.line(NOW, POST, placed(false), 142));
    JsonNode aws = line.get("_aws");
    assertEquals(NOW.toEpochMilli(), aws.get("Timestamp").asLong(), "EMF timestamps are epoch milliseconds");
    JsonNode directive = aws.get("CloudWatchMetrics").get(0);
    assertEquals("KiranaLoop/Orders", directive.get("Namespace").asText());
    assertEquals("[[\"Service\",\"City\"]]", directive.get("Dimensions").toString());
    assertEquals("OrdersPlaced", directive.get("Metrics").get(0).get("Name").asText());
    assertEquals("Count", directive.get("Metrics").get(0).get("Unit").asText());
    assertEquals("OrderValueInr", directive.get("Metrics").get(1).get("Name").asText());
    assertEquals("kl-place-order", line.get("Service").asText(), "each dimension needs a top-level key of the same name");
    assertEquals("Pune", line.get("City").asText());
    assertEquals(1, line.get("OrdersPlaced").asInt());
    assertEquals(1100, line.get("OrderValueInr").asInt());
    assertFalse(directive.get("Dimensions").toString().contains("orderId"), "an order ID as a dimension is a metric per order");
    assertFalse(directive.get("Dimensions").toString().contains("storeId"), "a store ID as a dimension is 20,000 metrics");
  }

  @Test
  void replaysAndFailuresAreNotCountedAsOrders() throws Exception {
    JsonNode replay = parse(OrderTelemetry.line(NOW, POST, placed(true), 20));
    assertEquals("order replayed", replay.get("message").asText());
    assertFalse(replay.has("_aws"), "a retry with the same Idempotency-Key is not a new order");
    JsonNode failed = parse(OrderTelemetry.line(NOW, POST,
        PlaceOrderService.Reply.error(503, "kl-orders is busy; retry with the same Idempotency-Key"), 2100));
    assertEquals("ERROR", failed.get("level").asText(), "the metric filter kl-place-order-errors counts these lines");
    assertTrue(failed.get("error").asText().contains("busy"));
    assertFalse(failed.has("_aws"));
  }
}
