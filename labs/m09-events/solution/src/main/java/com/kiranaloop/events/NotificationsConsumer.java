package com.kiranaloop.events;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.util.Map;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.ConditionalCheckFailedException;

/**
 * kl-notifications: tells the store owner that the order arrived, once per order, and never again for a replayed
 * event. The text message is printed, not sent: real SMS go through an SMS provider or the SMS channel of Amazon
 * SNS, and every message is billed.
 *
 * <p>An SMS is outside the database, so no transaction can cover both. This consumer claims the order first, with a
 * conditional write, and sends after: at most one SMS per order, even with two workers on two copies at the same
 * moment. The price is that a crash between the claim and the send loses that one SMS. A provider that accepts an
 * idempotency key removes the trade-off: send with the order ID as the key, then delete the message.
 */
public final class NotificationsConsumer implements Consumer {

  static final String NAME = "kl-notifications";
  static final long KEEP_CLAIMS_SECONDS = 35L * 24 * 3600;

  private final DynamoDbClient ddb;
  private final String table;

  public NotificationsConsumer(DynamoDbClient ddb, String table) {
    this.ddb = ddb;
    this.table = table;
  }

  @Override
  public String name() {
    return NAME;
  }

  @Override
  public String queueName() {
    return "kl-notifications-q";
  }

  @Override
  public Outcome handle(Envelope event) {
    if (event.isReplay()) {
      return Outcome.done("replayed event: no SMS sent again");
    }
    JsonNode d = event.detail();
    String orderId = d.path("orderId").asText("");
    String storeId = d.path("storeId").asText("");
    if (!OrderPlaced.ORDER_ID.matcher(orderId).matches() || !OrderPlaced.STORE_ID.matcher(storeId).matches()) {
      return Outcome.leave("rejected: no valid orderId and storeId to address the SMS to");
    }
    Map<String, AttributeValue> claim = Map.of(
        "PK", AttributeValue.fromS("IDEMPOTENCY#" + NAME + "#OrderPlaced#" + orderId),
        "SK", AttributeValue.fromS("SMS"),
        "sentAt", AttributeValue.fromS(Instant.now().toString()),
        "expiresAt", AttributeValue.fromN(Long.toString(Instant.now().getEpochSecond() + KEEP_CLAIMS_SECONDS)));
    try {
      ddb.putItem(p -> p.tableName(table).item(claim).conditionExpression("attribute_not_exists(PK)"));
    } catch (ConditionalCheckFailedException e) {
      return Outcome.done("duplicate: the SMS for " + orderId + " went out before, not sent again");
    }
    return Outcome.done("SMS to the owner of " + storeId + " (printed, not sent): \"" + text(orderId, d.path("totalInr")) + "\"");
  }

  /** The SMS text. "Rs." because the rupee sign is not in the GSM 7-bit SMS alphabet and would make it a Unicode SMS. */
  static String text(String orderId, JsonNode totalInr) {
    String amount = totalInr.isIntegralNumber() ? String.format("%,d", totalInr.asLong()) : "?";
    return "KiranaLoop: order " + orderId + " for Rs. " + amount + " received. Delivery slot to follow.";
  }
}
