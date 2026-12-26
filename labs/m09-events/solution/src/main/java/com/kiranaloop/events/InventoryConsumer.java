package com.kiranaloop.events;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItem;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItemsRequest;
import software.amazon.awssdk.services.dynamodb.model.TransactionCanceledException;

/**
 * kl-inventory: adds every OrderPlaced event to its store's sales figures for the day (units sold and number of
 * orders), which the reorder planner reads. It counts each order once, although SQS, a publisher's retry or a replay
 * can deliver the same order more than once, and it refuses events it cannot trust instead of guessing.
 */
public final class InventoryConsumer implements Consumer {

  static final String NAME = "kl-inventory";
  /** Claims outlive the longest window in which a copy can come back: the archive's 30 days of replays. */
  static final long KEEP_CLAIMS_SECONDS = 35L * 24 * 3600;

  private final DynamoDbClient ddb;
  private final String table;

  public InventoryConsumer(DynamoDbClient ddb, String table) {
    this.ddb = ddb;
    this.table = table;
  }

  @Override
  public String name() {
    return NAME;
  }

  @Override
  public String queueName() {
    return "kl-inventory-q";
  }

  @Override
  public Outcome handle(Envelope event) {
    OrderPlaced order;
    try {
      order = OrderPlaced.parse(event.detail());
    } catch (MalformedEventException e) {
      return Outcome.leave("rejected: " + e.getMessage());   // not deleted: SQS counts the receives
    }
    try {
      ddb.transactWriteItems(transaction(table, event, order, Instant.now()));
      return Outcome.done("applied: +" + order.units() + (order.units() == 1 ? " unit" : " units") + " for " + order.storeId() + " on " + order.day());
    } catch (TransactionCanceledException e) {
      if (e.hasCancellationReasons() && "ConditionalCheckFailed".equals(e.cancellationReasons().get(0).code())) {
        return Outcome.done("duplicate: " + order.orderId() + " is already counted, nothing changed");
      }
      throw e;   // anything else (throttling, a conflict): the message comes back and is tried again
    }
  }

  /**
   * One transaction with two writes. The first claims the order for this consumer and fails if the claim exists;
   * the second adds the order to the store's day. DynamoDB applies both or neither, so a second copy of the order
   * cancels the whole transaction and the figures move once.
   */
  static TransactWriteItemsRequest transaction(String table, Envelope event, OrderPlaced order, Instant now) {
    Map<String, AttributeValue> claim = new HashMap<>();
    claim.put("PK", s("IDEMPOTENCY#" + NAME + "#OrderPlaced#" + order.orderId()));
    claim.put("SK", s("CONSUMED"));
    claim.put("consumedAt", s(now.toString()));
    claim.put("expiresAt", n(now.getEpochSecond() + KEEP_CLAIMS_SECONDS));   // the table's TTL attribute
    if (event.id() != null) {
      claim.put("eventId", s(event.id()));
    }
    if (event.time() != null) {
      claim.put("eventTime", s(event.time()));
    }
    return TransactWriteItemsRequest.builder().transactItems(
        TransactWriteItem.builder().put(p -> p.tableName(table).item(claim)
            .conditionExpression("attribute_not_exists(PK)")).build(),
        TransactWriteItem.builder().update(u -> u.tableName(table)
            .key(Map.of("PK", s("STORE#" + order.storeId()), "SK", s("SALESDAY#" + order.day())))
            .updateExpression("ADD unitsSold :units, orders :one")
            .expressionAttributeValues(Map.of(":units", n(order.units()), ":one", n(1)))).build())
        .build();
  }

  static AttributeValue s(String v) {
    return AttributeValue.fromS(v);
  }

  static AttributeValue n(long v) {
    return AttributeValue.fromN(Long.toString(v));
  }
}
