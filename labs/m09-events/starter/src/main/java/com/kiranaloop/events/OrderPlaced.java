package com.kiranaloop.events;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * The detail of an OrderPlaced event: { orderId, storeId, items: [{ productId, qty }], totalInr, placedAt }.
 * {@link #parse} checks every field the inventory consumer relies on and refuses anything else with the reason, so
 * a bad event is rejected, delivered again by SQS and parked in the dead-letter queue, instead of being counted
 * wrongly.
 */
public record OrderPlaced(String orderId, String storeId, List<Item> items, long totalInr, OffsetDateTime placedAt) {

  /** One order line. */
  public record Item(String productId, int qty) {
  }

  static final Pattern ORDER_ID = Pattern.compile("ORD-\\d{4}-\\d{6}");
  static final Pattern STORE_ID = Pattern.compile("ST-[A-Z]{3}-\\d{4}");
  static final Pattern PRODUCT_ID = Pattern.compile("PR-[A-Z0-9]+(-[A-Z0-9]+)*");
  static final int MAX_QTY = 1000;

  /** Reads and checks the detail of one OrderPlaced event. */
  public static OrderPlaced parse(JsonNode detail) throws MalformedEventException {
    String orderId = id(detail, "orderId", ORDER_ID, "ORD-2026-000187");
    String storeId = id(detail, "storeId", STORE_ID, "ST-PUN-0042");
    List<Item> items = items(detail.get("items"));
    JsonNode total = detail.get("totalInr");
    if (total == null || !total.isIntegralNumber() || total.asLong() <= 0) {
      throw new MalformedEventException("totalInr must be a whole number of rupees above 0");
    }
    OffsetDateTime placedAt;
    try {
      placedAt = OffsetDateTime.parse(detail.path("placedAt").asText(""));
    } catch (DateTimeParseException e) {
      throw new MalformedEventException("placedAt must be a date and time with an offset, such as 2026-12-23T10:15:00+05:30");
    }
    return new OrderPlaced(orderId, storeId, items, total.asLong(), placedAt);
  }

  /** The order lines: a non-empty list, each line with a product ID and a whole quantity from 1 to 1,000. */
  static List<Item> items(JsonNode items) throws MalformedEventException {
    // EXERCISE 4: write this check. Throw a MalformedEventException, with a reason a person can act on, when items
    //   is missing or null (the old store app sends one productId and qty at the top level instead), when it is not
    //   an array or is empty, when a line's productId does not match PRODUCT_ID, or when its qty is not a whole JSON
    //   number (isIntegralNumber(): the string "4" and 4.5 do not count) from 1 to MAX_QTY. Otherwise return the
    //   lines as an unmodifiable list (List.copyOf). OrderPlacedTest in src/test/java checks your rules once you
    //   delete its @Disabled line.
    throw Exercise.notDone(4, "OrderPlaced.items() does not check the order lines yet (starter/src/main/java)");
  }

  /** Units in the whole order. */
  public int units() {
    return items.stream().mapToInt(Item::qty).sum();
  }

  /** The store's local date (IST for KiranaLoop): the day the order counts towards. */
  public String day() {
    return placedAt.toLocalDate().toString();
  }

  private static String id(JsonNode d, String field, Pattern pattern, String example) throws MalformedEventException {
    JsonNode v = d.get(field);
    String s = v == null || !v.isTextual() ? "" : v.asText();
    if (!pattern.matcher(s).matches()) {
      throw new MalformedEventException(field + " is missing or not an ID such as " + example);
    }
    return s;
  }
}
