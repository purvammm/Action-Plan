package com.kiranaloop.data;

import java.io.PrintStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.DoubleAdder;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.CancellationReason;
import software.amazon.awssdk.services.dynamodb.model.ConditionalCheckFailedException;
import software.amazon.awssdk.services.dynamodb.model.QueryResponse;
import software.amazon.awssdk.services.dynamodb.model.ReturnConsumedCapacity;
import software.amazon.awssdk.services.dynamodb.model.ReturnValue;
import software.amazon.awssdk.services.dynamodb.model.Select;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItem;
import software.amazon.awssdk.services.dynamodb.model.TransactWriteItemsResponse;
import software.amazon.awssdk.services.dynamodb.model.TransactionCanceledException;

/**
 * The oversell test of the Module 7 lab. A festival offer puts 100 bags of atta (PR-ATTA-5KG) in the stock of
 * Sharma Kirana Stores (ST-PUN-0042); 20 writers start at the same moment and each tries to place 10 orders of one
 * bag, 200 attempts for 100 bags.
 *
 * <ul>
 *   <li>unsafe: each writer reads qty, checks it in Java and writes qty - 1 back, with no condition. Two writers
 *       that read the same qty both succeed and one decrement is lost: more than 100 orders are confirmed.</li>
 *   <li>safe: each writer also reads qty first (access pattern 5, strongly consistent) and answers "sold out" at once
 *       when it sees 0, but the read is only advice. The guard is the write: one TransactWriteItems per order
 *       (lesson 7.8) that puts the order only if it does not exist and takes a bag only if qty &gt;= 1. A writer
 *       whose read saw a bag that another writer took a moment later is refused by that condition. Exactly 100
 *       orders succeed.</li>
 * </ul>
 */
public final class OversellTest {
  public static final String STORE = SampleData.STORE;
  public static final String PRODUCT = "PR-ATTA-5KG";
  public static final String OFFER_DATE = "2026-12-24";
  public static final int OFFER_STOCK = 100;
  public static final int WRITERS = 20;
  public static final int ORDERS_PER_WRITER = 10;
  /** Tries per checkout before it gives up on transaction conflicts and the customer is asked to try again. */
  public static final int MAX_ATTEMPTS = 20;

  /** How one checkout ended: SOLD_OUT was refused by the stock condition, SEEN_SOLD_OUT read qty 0 first. */
  public enum Outcome { CONFIRMED, SOLD_OUT, SEEN_SOLD_OUT, ALREADY_PLACED, RETRY, GAVE_UP }

  /** What a run did. */
  public record Report(boolean safe, int attempts, int confirmed, int seenSoldOut, int refused, int gaveUp, int conflicts,
      int finalStock, int offerOrders, double readUnits, double writeUnits, long millis) {
    /** No oversell: every bag sold has exactly one order, and the stock never went below zero. */
    public boolean noOversell() {
      return finalStock >= 0 && confirmed + finalStock == OFFER_STOCK && offerOrders == confirmed;
    }
  }

  private final DynamoDbClient ddb;
  private final String table;
  private final Backoff backoff;
  private final int maxAttempts;

  public OversellTest(DynamoDbClient ddb, String table, Backoff backoff, int maxAttempts) {
    this.ddb = ddb;
    this.table = table;
    this.backoff = backoff;
    this.maxAttempts = maxAttempts;
  }

  static Map<String, AttributeValue> stockKey() {
    return KlOrders.key(KlOrders.storePk(STORE), KlOrders.stockSk(PRODUCT));
  }

  /** The order ID of attempt k (0 to 9) of writer w (0 to 19): ORD-2026-200001 to ORD-2026-200200. */
  static String orderId(int writer, int k) {
    return String.format("ORD-2026-%06d", 200001 + writer * ORDERS_PER_WRITER + k);
  }

  static Map<String, AttributeValue> offerOrder(String orderId) {
    return KlOrders.order(new KlOrders.Order(orderId, STORE, OFFER_DATE, OFFER_DATE + "T10:00:00+05:30", "PLACED",
        List.of(new KlOrders.Line(PRODUCT, 1, SampleData.product(PRODUCT).priceInr()))));
  }

  /**
   * Builds the checkout transaction for one order of one bag. Action [0] puts the order only if no item with its
   * key exists; action [1] takes one bag only if at least one is left. Either both happen or neither does.
   */
  static List<TransactWriteItem> checkout(String table, String orderId) {
    Map<String, AttributeValue> order = offerOrder(orderId);
    // EXERCISE 4a: return two actions for one TransactWriteItems call (lesson 7.8):
    //   [0] a Put of the order item with the condition attribute_not_exists(PK), so the same order is never written
    //       twice;
    //   [1] an Update of stockKey() with SET qty = qty - :one and the condition qty >= :one (":one" is the number 1),
    //       so a bag is taken only while one is left.
    //   Without the conditions this is the unsafe checkout again: 20 writers would sell the same bags.
    throw new UnsupportedOperationException("EXERCISE 4 is not done: OversellTest.checkout builds no transaction yet ("
        + order.get("SK").s() + ")");
  }

  /**
   * Reads the cancellation reasons of a failed checkout, one per action in request order (lesson 7.8).
   */
  static Outcome classify(List<CancellationReason> reasons) {
    // EXERCISE 4b: reasons.get(0) belongs to the order, reasons.get(1) to the stock item; each has a code().
    //   ConditionalCheckFailed on the order means it already exists: an earlier attempt of ours succeeded although we
    //   did not hear back (ALREADY_PLACED). ConditionalCheckFailed on the stock means sold out (SOLD_OUT): an answer,
    //   not an error. A code for which retryable(code) is true on either action means "not now" (RETRY): nothing was
    //   written, so another try is safe. Anything else: throw an IllegalStateException. Then delete the @Disabled line
    //   in CheckoutTest.
    throw new UnsupportedOperationException("EXERCISE 4 is not done: OversellTest.classify reads no cancellation reason yet ("
        + reasons.size() + " reasons)");
  }

  /** Reasons that say "not now" rather than "no": another transaction held the item, or the table was throttled. */
  private static boolean retryable(String code) {
    return "TransactionConflict".equals(code) || "ThrottlingError".equals(code) || "ProvisionedThroughputExceeded".equals(code);
  }

  /** Access pattern 5: one stock item, strongly consistent, before reserving it. */
  int stockLeft(DoubleAdder readUnits) {
    var r = ddb.getItem(b -> b.tableName(table).key(stockKey()).consistentRead(true)
        .returnConsumedCapacity(ReturnConsumedCapacity.TOTAL));
    if (r.consumedCapacity() != null && r.consumedCapacity().capacityUnits() != null) {
      readUnits.add(r.consumedCapacity().capacityUnits());
    }
    return Integer.parseInt(r.item().get("qty").n());
  }

  /** One safe checkout: read first, then the conditional transaction, retrying conflicts with backoff. */
  Outcome placeSafely(String orderId, AtomicInteger conflicts, DoubleAdder readUnits, DoubleAdder units) {
    List<TransactWriteItem> actions = checkout(table, orderId);
    for (int attempt = 0; attempt < maxAttempts; attempt++) {
      if (stockLeft(readUnits) < 1) {
        return Outcome.SEEN_SOLD_OUT;   // advice only: the condition below is what stops an oversell
      }
      try {
        TransactWriteItemsResponse r = ddb.transactWriteItems(t -> t.transactItems(actions)
            .returnConsumedCapacity(ReturnConsumedCapacity.TOTAL));
        if (r.hasConsumedCapacity()) {
          r.consumedCapacity().forEach(c -> units.add(c.capacityUnits() == null ? 0 : c.capacityUnits()));
        }
        return Outcome.CONFIRMED;
      } catch (TransactionCanceledException e) {
        Outcome outcome = classify(e.cancellationReasons());
        if (outcome == Outcome.ALREADY_PLACED) {
          return Outcome.CONFIRMED;   // the order exists: an earlier attempt of ours went through
        }
        if (outcome != Outcome.RETRY) {
          return outcome;
        }
        conflicts.incrementAndGet();
        backoff.pause(attempt);
      }
    }
    return Outcome.GAVE_UP;
  }

  /** The bug: read, check in Java, write back. Nothing stops two writers from selling the same bag. */
  Outcome placeUnsafely(String orderId, DoubleAdder readUnits, DoubleAdder units) {
    int qty = stockLeft(readUnits);
    if (qty < 1) {
      return Outcome.SEEN_SOLD_OUT;
    }
    var put = ddb.putItem(b -> b.tableName(table).item(offerOrder(orderId)).returnConsumedCapacity(ReturnConsumedCapacity.TOTAL));
    var upd = ddb.updateItem(b -> b.tableName(table).key(stockKey())
        .updateExpression("SET qty = :left")
        .expressionAttributeValues(Map.of(":left", KlOrders.n(qty - 1)))
        .returnConsumedCapacity(ReturnConsumedCapacity.TOTAL));
    for (var c : List.of(put.consumedCapacity(), upd.consumedCapacity())) {
      if (c != null && c.capacityUnits() != null) {
        units.add(c.capacityUnits());
      }
    }
    return Outcome.CONFIRMED;
  }

  /** Deletes the offer orders of earlier runs and puts 100 bags of atta in stock, with no GSI2 keys. */
  public int reset() {
    List<Map<String, AttributeValue>> keys = offerOrderKeys();
    if (!keys.isEmpty()) {
      new BatchWriter(ddb, table, backoff, 8).deleteAll(keys);
    }
    Map<String, AttributeValue> item = new HashMap<>(KlOrders.stock(STORE, SampleData.product(PRODUCT), OFFER_STOCK));
    ddb.putItem(b -> b.tableName(table).item(item));
    return keys.size();
  }

  private List<Map<String, AttributeValue>> offerOrderKeys() {
    List<Map<String, AttributeValue>> keys = new ArrayList<>();
    Map<String, AttributeValue> start = null;
    do {
      final Map<String, AttributeValue> from = start;
      QueryResponse r = ddb.query(b -> {
        b.tableName(table).keyConditionExpression("PK = :pk AND begins_with(SK, :d)")
            .expressionAttributeValues(Map.of(":pk", KlOrders.s(KlOrders.storePk(STORE)), ":d", KlOrders.s("ORDER#" + OFFER_DATE + "#")))
            .projectionExpression("PK, SK");
        if (from != null) {
          b.exclusiveStartKey(from);
        }
      });
      keys.addAll(r.items());
      start = r.hasLastEvaluatedKey() && !r.lastEvaluatedKey().isEmpty() ? r.lastEvaluatedKey() : null;
    } while (start != null);
    return keys;
  }

  /** Runs 20 writers at once. */
  public Report run(boolean safe) throws InterruptedException {
    AtomicInteger confirmed = new AtomicInteger();
    AtomicInteger seen = new AtomicInteger();
    AtomicInteger refused = new AtomicInteger();
    AtomicInteger gaveUp = new AtomicInteger();
    AtomicInteger conflicts = new AtomicInteger();
    DoubleAdder readUnits = new DoubleAdder();
    DoubleAdder units = new DoubleAdder();
    CountDownLatch go = new CountDownLatch(1);
    long started;
    try (ExecutorService pool = Executors.newFixedThreadPool(WRITERS)) {
      List<Future<?>> writers = new ArrayList<>();
      for (int w = 0; w < WRITERS; w++) {
        final int writer = w;
        writers.add(pool.submit(() -> {
          go.await();
          for (int k = 0; k < ORDERS_PER_WRITER; k++) {
            String id = orderId(writer, k);
            Outcome o = safe ? placeSafely(id, conflicts, readUnits, units) : placeUnsafely(id, readUnits, units);
            switch (o) {
              case CONFIRMED -> confirmed.incrementAndGet();
              case SEEN_SOLD_OUT -> seen.incrementAndGet();
              case SOLD_OUT -> refused.incrementAndGet();
              default -> gaveUp.incrementAndGet();
            }
          }
          return null;
        }));
      }
      started = System.nanoTime();
      go.countDown();
      for (Future<?> f : writers) {
        try {
          f.get();
        } catch (java.util.concurrent.ExecutionException e) {
          if (e.getCause() instanceof RuntimeException re) {
            throw re;   // an unfinished exercise, a throttled table that never recovered, or an AWS error
          }
          throw new IllegalStateException("a writer failed: " + e.getCause().getMessage(), e.getCause());
        }
      }
    }
    long millis = (System.nanoTime() - started) / 1_000_000;
    int left = Integer.parseInt(ddb.getItem(b -> b.tableName(table).key(stockKey()).consistentRead(true))
        .item().get("qty").n());
    int orders = ddb.query(b -> b.tableName(table).keyConditionExpression("PK = :pk AND begins_with(SK, :d)")
        .expressionAttributeValues(Map.of(":pk", KlOrders.s(KlOrders.storePk(STORE)), ":d", KlOrders.s("ORDER#" + OFFER_DATE + "#")))
        .select(Select.COUNT).consistentRead(true)).count();
    return new Report(safe, WRITERS * ORDERS_PER_WRITER, confirmed.get(), seen.get(), refused.get(), gaveUp.get(),
        conflicts.get(), left, orders, readUnits.sum(), units.sum(), millis);
  }

  /**
   * What the low-stock consumer of lesson 7.8 does when it sees qty fall below the reorder level: it adds the sparse
   * GSI2 keys, with conditions that make a repeat harmless. Returns false when the item is not low (or already marked).
   */
  public boolean markLowStock() {
    try {
      ddb.updateItem(b -> b.tableName(table).key(stockKey())
          .updateExpression("SET GSI2PK = :low, GSI2SK = SK")
          .conditionExpression("qty < reorderLevel AND attribute_not_exists(GSI2PK)")
          .expressionAttributeValues(Map.of(":low", KlOrders.s(KlOrders.lowStockPk(STORE))))
          .returnValues(ReturnValue.NONE));
      return true;
    } catch (ConditionalCheckFailedException e) {
      return false;
    }
  }

  public static void print(Report r, PrintStream out) {
    if (r.safe()) {
      out.printf("Safe checkout (one TransactWriteItems per order: put the order if absent, take a bag only if qty >= 1)%n");
    } else {
      out.printf("Unsafe checkout (read qty, check it in Java, write qty - 1 back, no condition)%n");
    }
    out.printf("  %d writers x %d orders of 1 bag = %d attempts for %d bags of %s at %s%n", WRITERS, ORDERS_PER_WRITER,
        r.attempts(), OFFER_STOCK, PRODUCT, STORE);
    if (r.safe()) {
      out.printf("  confirmed %d, sold out %d (%d when the read already showed 0, %d refused by the condition qty >= :one), gave up %d%n",
          r.confirmed(), r.seenSoldOut() + r.refused(), r.seenSoldOut(), r.refused(), r.gaveUp());
    } else {
      out.printf("  confirmed %d, sold out %d%n", r.confirmed(), r.seenSoldOut());
    }
    if (r.safe()) {
      out.printf("  transaction conflicts retried with backoff: %d%n", r.conflicts());
    }
    out.printf("  stock left %d, offer orders in kl-orders %d; %s read units, %s write units, %d ms%n", r.finalStock(),
        r.offerOrders(), AccessPatterns.fmt(r.readUnits()), AccessPatterns.fmt(r.writeUnits()), r.millis());
    if (r.gaveUp() > 0) {
      out.printf("  %d checkout(s) still met a conflict after %d tries: those customers would be asked to try again%n",
          r.gaveUp(), MAX_ATTEMPTS);
    }
    if (r.noOversell()) {
      out.printf("  PASS: no oversell. %d bags sold, %d orders, %d bags left, and the stock never went below 0%n",
          r.confirmed(), r.offerOrders(), r.finalStock());
    } else {
      int sold = OFFER_STOCK - r.finalStock();
      out.printf("  OVERSOLD: %d orders confirmed for %d bags, and the stock says %d bags were sold: %d decrements were lost%n",
          r.confirmed(), OFFER_STOCK, sold, r.confirmed() - sold);
    }
  }
}
