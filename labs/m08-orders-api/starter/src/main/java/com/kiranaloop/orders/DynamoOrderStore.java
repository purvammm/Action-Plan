package com.kiranaloop.orders;

import com.kiranaloop.orders.PlaceOrderService.Busy;
import com.kiranaloop.orders.PlaceOrderService.KeyAlreadyUsed;
import com.kiranaloop.orders.PlaceOrderService.KeyRecord;
import com.kiranaloop.orders.PlaceOrderService.NewOrder;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.CancellationReason;
import software.amazon.awssdk.services.dynamodb.model.KeysAndAttributes;
import software.amazon.awssdk.services.dynamodb.model.ReturnValuesOnConditionCheckFailure;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItem;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItemsRequest;
import software.amazon.awssdk.services.dynamodb.model.TransactionCanceledException;

/** PlaceOrderService.Store on the single table kl-orders, with the item shapes of lessons 7.7 and 7.8. */
public final class DynamoOrderStore implements PlaceOrderService.Store {
  private final DynamoDbClient ddb;
  private final String table;

  public DynamoOrderStore(DynamoDbClient ddb, String table) {
    this.ddb = ddb;
    this.table = table;
  }

  /** One BatchGetItem for the stock items of the order's products: STORE#<store> / STOCK#<product>. */
  @Override
  public Map<String, Integer> prices(String storeId, Collection<String> productIds) {
    List<Map<String, AttributeValue>> keys = productIds.stream().map(p -> key("STORE#" + storeId, "STOCK#" + p)).toList();
    Map<String, KeysAndAttributes> pending = Map.of(table, KeysAndAttributes.builder().keys(keys)
        .projectionExpression("SK, priceInr").build());
    Map<String, Integer> prices = new HashMap<>();
    for (int call = 0; call < 4 && !pending.isEmpty(); call++) {
      final Map<String, KeysAndAttributes> request = pending;
      var response = ddb.batchGetItem(b -> b.requestItems(request));
      for (Map<String, AttributeValue> item : response.responses().getOrDefault(table, List.of())) {
        if (item.containsKey("priceInr")) {
          prices.put(item.get("SK").s().substring("STOCK#".length()), Integer.parseInt(item.get("priceInr").n()));
        }
      }
      pending = response.hasUnprocessedKeys() ? response.unprocessedKeys() : Map.of();   // resend only what was not read
    }
    if (!pending.isEmpty()) {
      throw new Busy("kl-orders did not return every stock item");
    }
    return prices;
  }

  /** The order and the key record, both only if new, in one all-or-nothing transaction. */
  static TransactWriteItemsRequest createRequest(String table, NewOrder o) {
    Map<String, AttributeValue> order = new LinkedHashMap<>(key("STORE#" + o.storeId(), o.orderSk()));
    order.put("GSI1PK", s("ORDER#" + o.orderId()));             // GSI1 finds an order by its ID alone
    order.put("GSI1SK", s("ORDER"));
    order.put("orderId", s(o.orderId()));
    order.put("storeId", s(o.storeId()));
    order.put("status", s("PLACED"));
    order.put("totalInr", n(o.totalInr()));
    order.put("placedAt", s(o.placedAt()));
    order.put("idempotencyKey", s(o.idempotencyKey()));
    order.put("lines", AttributeValue.fromL(o.lines().stream().map(l -> AttributeValue.fromM(Map.of(
        "productId", s(l.productId()), "qty", n(l.qty()), "priceInr", n(l.priceInr())))).toList()));

    Map<String, AttributeValue> keyRecord = new LinkedHashMap<>(key("IDEMPOTENCY#" + o.idempotencyKey(), "REQUEST"));
    keyRecord.put("orderId", s(o.orderId()));
    keyRecord.put("orderSk", s(o.orderSk()));
    keyRecord.put("storeId", s(o.storeId()));
    keyRecord.put("requestHash", s(o.requestHash()));
    keyRecord.put("totalInr", n(o.totalInr()));
    keyRecord.put("placedAt", s(o.placedAt()));
    keyRecord.put("expiresAt", n(o.keyExpiresAt()));             // the table's TTL attribute: gone a day later

    List<TransactWriteItem> actions = new ArrayList<>();
    // EXERCISE 2: add two Put actions to actions, in this order (the cancellation reasons come back in the same order):
    //   [0] the order item, only if it does not exist yet: conditionExpression "attribute_not_exists(PK)";
    //   [1] the key record, only if it does not exist yet, with returnValuesOnConditionCheckFailure ALL_OLD, so that
    //       a repeated key brings the first request's record back in the cancellation reason (no second read).
    //   Shape: TransactWriteItem.builder().put(p -> p.tableName(table).item(...).conditionExpression(...)).build()
    if (actions.isEmpty()) {
      throw new UnsupportedOperationException("EXERCISE 2 is not done: DynamoOrderStore.createRequest writes nothing");
    }
    return TransactWriteItemsRequest.builder().transactItems(actions).build();
  }

  @Override
  public void create(NewOrder order) {
    try {
      ddb.transactWriteItems(createRequest(table, order));
    } catch (TransactionCanceledException e) {
      List<CancellationReason> reasons = e.hasCancellationReasons() ? e.cancellationReasons() : List.of();
      String orderReason = reasons.size() > 0 ? reasons.get(0).code() : "";
      String keyReason = reasons.size() > 1 ? reasons.get(1).code() : "";
      if ("ConditionalCheckFailed".equals(keyReason)) {           // reason [1]: this key was used before
        throw new KeyAlreadyUsed(record(reasons.get(1).item(), order.idempotencyKey()));
      }
      if ("TransactionConflict".equals(orderReason) || "TransactionConflict".equals(keyReason)) {
        throw new Busy("another request was writing the same items");   // e.g. a double tap: retry, then replay
      }
      if ("ConditionalCheckFailed".equals(orderReason)) {        // reason [0]: the random order ID is taken today
        throw new Busy("order ID " + order.orderId() + " is taken");
      }
      throw e;
    }
  }

  private KeyRecord record(Map<String, AttributeValue> item, String idempotencyKey) {
    if (item == null || item.isEmpty()) {                          // no ALL_OLD item: read the record instead
      item = ddb.getItem(g -> g.tableName(table).consistentRead(true).key(key("IDEMPOTENCY#" + idempotencyKey, "REQUEST"))).item();
    }
    return new KeyRecord(item.get("orderId").s(), item.get("orderSk").s(), item.get("requestHash").s(),
        Integer.parseInt(item.get("totalInr").n()), item.get("placedAt").s());
  }

  /** Query GSI1 on ORDER#<id>: the order whatever its store and date. GSI reads are eventually consistent. */
  @Override
  public Optional<Map<String, Object>> find(String storeId, String orderId) {
    var items = ddb.query(q -> q.tableName(table).indexName("GSI1")
        .keyConditionExpression("GSI1PK = :o AND GSI1SK = :t")
        .expressionAttributeValues(Map.of(":o", s("ORDER#" + orderId), ":t", s("ORDER")))).items();
    if (items.isEmpty() || !storeId.equals(items.get(0).get("storeId").s())) {
      return Optional.empty();
    }
    Map<String, AttributeValue> item = items.get(0);
    Map<String, Object> order = new LinkedHashMap<>();
    order.put("orderId", orderId);
    order.put("status", item.get("status").s());
    order.put("totalInr", Integer.parseInt(item.get("totalInr").n()));
    order.put("placedAt", item.get("placedAt").s());
    for (String optional : List.of("failureReason", "utr", "confirmedAt", "failedAt")) {
      if (item.containsKey(optional)) {
        order.put(optional, item.get(optional).s());
      }
    }
    order.put("lines", item.get("lines").l().stream().map(l -> Map.of(
        "productId", l.m().get("productId").s(), "qty", Integer.parseInt(l.m().get("qty").n()))).toList());
    return Optional.of(order);
  }

  static Map<String, AttributeValue> key(String pk, String sk) {
    return Map.of("PK", s(pk), "SK", s(sk));
  }

  private static AttributeValue s(String v) { return AttributeValue.fromS(v); }

  private static AttributeValue n(long v) { return AttributeValue.fromN(Long.toString(v)); }
}
