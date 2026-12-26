package com.kiranaloop.events;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * An EventBridge event as a rule delivers it to an SQS queue: the message body is the whole event, with the
 * envelope (id, source, detail-type, time) and the publisher's payload in detail. EventBridge adds replay-name to an
 * event that a replay sends again.
 */
public record Envelope(String id, String source, String detailType, String time, String replayName, JsonNode detail) {

  static final ObjectMapper JSON = new ObjectMapper();

  /** Reads an SQS message body; anything that is not an EventBridge event with a detail object is malformed. */
  public static Envelope parse(String body) throws MalformedEventException {
    JsonNode n;
    try {
      n = JSON.readTree(body);
    } catch (JsonProcessingException e) {
      throw new MalformedEventException("the message body is not JSON");
    }
    if (n == null || !n.isObject()) {
      throw new MalformedEventException("the message body is not a JSON object");
    }
    JsonNode detail = n.get("detail");
    if (detail == null || !detail.isObject()) {
      throw new MalformedEventException("the event has no detail object");
    }
    return new Envelope(text(n, "id"), text(n, "source"), text(n, "detail-type"), text(n, "time"),
        text(n, "replay-name"), detail);
  }

  public boolean isReplay() {
    return replayName != null;
  }

  /** "OrderPlaced ORD-2026-000187", with "(replay …)" for a replayed copy: how the consumers name an event. */
  public String label() {
    String order = detail.path("orderId").asText("(no orderId)");
    return detailType + " " + order + (isReplay() ? " (replay " + replayName + ")" : "");
  }

  private static String text(JsonNode n, String field) {
    JsonNode v = n.get(field);
    return v == null || v.isNull() ? null : v.asText();
  }
}
