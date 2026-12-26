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

  /** One transaction with two writes, so that DynamoDB applies both or neither. */
  static TransactWriteItemsRequest transaction(String table, Envelope event, OrderPlaced order, Instant now) {
    // EXERCISE 5: build the TransactWriteItemsRequest for table.
    //   First write: a Put of the claim item, with PK "IDEMPOTENCY#kl-inventory#OrderPlaced#" + the order ID and SK
    //   "CONSUMED", the attributes consumedAt (now), expiresAt (now in epoch seconds plus KEEP_CLAIMS_SECONDS: the
    //   table's TTL attribute) and, when they are not null, eventId and eventTime from the envelope, with the
    //   condition attribute_not_exists(PK).
    //   Second write: an Update of PK "STORE#" + the store ID and SK "SALESDAY#" + order.day(), with the update
    //   expression "ADD unitsSold :units, orders :one".
    //   When the claim already exists the condition fails, DynamoDB cancels both writes and handle() reports a
    //   duplicate. Lesson 9.1 shows the pattern; InventoryTransactionTest checks your request once you delete its
    //   @Disabled line.
    throw Exercise.notDone(5, "InventoryConsumer.transaction() does not build the transaction yet (starter/src/main/java)");
  }

  static AttributeValue s(String v) {
    return AttributeValue.fromS(v);
  }

  static AttributeValue n(long v) {
    return AttributeValue.fromN(Long.toString(v));
  }
}
