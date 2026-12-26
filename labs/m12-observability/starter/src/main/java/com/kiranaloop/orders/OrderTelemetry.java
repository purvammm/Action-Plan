package com.kiranaloop.orders;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;

/**
 * What kl-place-order tells CloudWatch about every request: one JSON log line with the same keys each time, and, for
 * a new order, the same line in Embedded Metric Format (EMF), so that CloudWatch Logs extracts OrdersPlaced and
 * OrderValueInr from it. No PutMetricData call is made on the request path. Pure functions, so the unit tests can
 * check the exact shape of a line.
 *
 * <p>Keys of every line: timestamp (RFC 3339, UTC), level (INFO, WARN for 4xx, ERROR for 5xx), message, Service,
 * City, route, status, storeId, orderId, replayed, totalInr, latencyMs, requestId (Lambda's), apiRequestId (API
 * Gateway's, also in the access log), traceId (X-Ray), environmentId and, for 4xx and 5xx, error. Service and City
 * are capitalised because they are the metric dimensions: EMF reads a dimension's value from the top-level key with
 * exactly the dimension's name.
 */
public final class OrderTelemetry {
  static final String NAMESPACE = "KiranaLoop/Orders";
  static final String SERVICE = "kl-place-order";
  /** Lambda puts the X-Ray trace header of each invocation in this system property (Java 17 and later). */
  static final String TRACE_PROPERTY = "com.amazonaws.xray.traceHeader";

  private static final ObjectMapper JSON = new ObjectMapper();

  /** What the handler knows about one request, besides the reply. */
  public record Request(String route, String storeId, String requestId, String apiRequestId, String traceHeader,
      String environmentId) { }

  private OrderTelemetry() { }

  /**
   * The trace ID as X-Ray shows it, from a trace header such as
   * {@code Root=1-6b30213c-0123456789abcdef01234561;Parent=53995c3f42cd8ad8;Sampled=1}; empty when there is none.
   */
  static String traceId(String traceHeader) {
    if (traceHeader == null) {
      return "";
    }
    for (String part : traceHeader.split(";")) {
      String p = part.trim();
      if (p.startsWith("Root=") && p.length() > "Root=".length()) {
        return p.substring("Root=".length());
      }
    }
    return "";
  }

  /** The city of a store from its ID: ST-PUN-0042 is in Pune. Few values, so it is safe as a metric dimension. */
  static String cityOf(String storeId) {
    if (storeId == null || storeId.length() < 6 || !storeId.startsWith("ST-")) {
      return "Unknown";
    }
    return switch (storeId.substring(3, 6)) {
      case "PUN" -> "Pune";
      case "HYD" -> "Hyderabad";
      case "BLR" -> "Bengaluru";
      default -> "Other";
    };
  }

  /** The log line of one request; for a new order it also carries the EMF directive and the two metric values. */
  static ObjectNode line(Instant now, Request request, PlaceOrderService.Reply reply, long latencyMs) {
    int status = reply.status();
    Object orderId = reply.body().get("orderId");
    Object total = reply.body().get("totalInr");
    ObjectNode line = JSON.createObjectNode();
    line.put("timestamp", DateTimeFormatter.ISO_INSTANT.format(now.truncatedTo(ChronoUnit.MILLIS)));
    line.put("level", status >= 500 ? "ERROR" : status >= 400 ? "WARN" : "INFO");
    line.put("message", message(reply));
    line.put("Service", SERVICE);
    line.put("City", cityOf(request.storeId()));
    line.put("route", request.route());
    line.put("status", status);
    line.put("storeId", request.storeId());
    line.put("orderId", orderId == null ? null : orderId.toString());
    line.put("replayed", reply.replayed());
    if (total instanceof Number n) {
      line.put("totalInr", n.intValue());
    }
    line.put("latencyMs", latencyMs);
    line.put("requestId", request.requestId());
    line.put("apiRequestId", request.apiRequestId());
    line.put("traceId", traceId(request.traceHeader()));
    line.put("environmentId", request.environmentId());
    if (status >= 400 && reply.body().get("error") != null) {
      line.put("error", reply.body().get("error").toString());
    }
    if (status == 201 && !reply.replayed() && total instanceof Number n) {
      addOrderMetrics(line, now.toEpochMilli(), n.intValue());   // replays are not new orders, so they are not counted
    }
    return line;
  }

  /**
   * Makes the line an EMF document: an _aws object with the timestamp (epoch milliseconds) and one metric directive
   * (namespace, one dimension set [Service, City], two metric definitions), and the metric values as top-level keys.
   * The dimension values are the line's Service and City keys. orderId and storeId stay plain properties: searchable
   * in Logs Insights, but never dimensions, because every value of a dimension is a new metric that is billed.
   */
  static ObjectNode addOrderMetrics(ObjectNode line, long timestampMillis, int totalInr) {
    // EXERCISE 1: make this line an Embedded Metric Format document, so that CloudWatch Logs extracts two metrics from
    //   it and the handler never calls PutMetricData:
    //   - an object "_aws" with "Timestamp" (timestampMillis: epoch milliseconds, not seconds) and "CloudWatchMetrics",
    //     an array with one directive: "Namespace" NAMESPACE, "Dimensions" [["Service", "City"]] (one dimension set),
    //     and "Metrics" [{"Name": "OrdersPlaced", "Unit": "Count"}, {"Name": "OrderValueInr", "Unit": "None"}];
    //   - the values as top-level keys of the line: "OrdersPlaced" 1 and "OrderValueInr" totalInr.
    //   The line already has top-level Service and City keys, which EMF reads as the dimension values. Never put
    //   orderId or storeId into Dimensions: every value of a dimension is one more metric, billed every month.
    //   Shape: ObjectNode aws = line.putObject("_aws"); then aws.putArray("CloudWatchMetrics").addObject() and so on.
    //   Until then orders still work (telemetry must never break the order path), but OrdersPlaced has no data and
    //   the first graph of the dashboard stays empty. Delete the @Disabled line in OrderTelemetryTest to check it.
    return line;
  }

  static String toJson(ObjectNode line) {
    return line.toString();
  }

  private static String message(PlaceOrderService.Reply reply) {
    int status = reply.status();
    if (status == 201) {
      return reply.replayed() ? "order replayed" : "order placed";
    }
    if (status == 200) {
      return "order read";
    }
    if (status >= 500) {
      return "request failed";
    }
    return "request rejected";
  }
}
