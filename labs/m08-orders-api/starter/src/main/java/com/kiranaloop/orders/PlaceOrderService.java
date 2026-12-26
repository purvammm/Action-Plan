package com.kiranaloop.orders;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Supplier;
import java.util.regex.Pattern;

/**
 * What POST /orders and GET /orders/{id} do, without Lambda or the AWS SDK, so that unit tests can drive it with
 * fakes. The order and its Idempotency-Key record are written together in one transaction (Store.create), then
 * the saga kl-order-saga is started with the order ID as the execution name.
 */
public final class PlaceOrderService {

  /** The order data in kl-orders (DynamoOrderStore in Lambda, a fake in the tests). */
  public interface Store {
    /** Price in rupees of each product the store stocks; products it does not stock are missing from the map. */
    Map<String, Integer> prices(String storeId, Collection<String> productIds);

    /** Writes the order and the key record in one transaction; throws KeyAlreadyUsed or Busy. */
    void create(NewOrder order);

    /** The order as GET /orders/{id} shows it, only if it belongs to this store. */
    Optional<Map<String, Object>> find(String storeId, String orderId);
  }

  /** Starts kl-order-saga. Must be idempotent: a second start for the same order ID is not an error. */
  public interface Saga {
    void start(String orderId, String inputJson);
  }

  /** Everything the transaction writes. keyExpiresAt is the TTL of the key record, in epoch seconds. */
  public record NewOrder(String orderId, String storeId, String orderSk, String placedAt, int totalInr,
      List<PricedLine> lines, String upiVpa, String idempotencyKey, String requestHash, long keyExpiresAt) { }

  public record PricedLine(String productId, int qty, int priceInr) { }

  /** The Idempotency-Key record as it was stored with the first request. */
  public record KeyRecord(String orderId, String orderSk, String requestHash, int totalInr, String placedAt) { }

  /** The key record already exists: this request repeats an earlier one (or misuses its key). */
  public static final class KeyAlreadyUsed extends RuntimeException {
    private final KeyRecord record;

    public KeyAlreadyUsed(KeyRecord record) {
      super("Idempotency-Key already used for " + record.orderId(), null, false, false);
      this.record = record;
    }

    public KeyRecord record() { return record; }
  }

  /** Nothing was written and trying again may work: a TransactionConflict, or the random order ID was taken. */
  public static final class Busy extends RuntimeException {
    public Busy(String message) { super(message, null, false, false); }
  }

  /** What the handler turns into an HTTP response. */
  public record Reply(int status, Map<String, Object> body, boolean replayed) {
    static Reply error(int status, String message) {
      return new Reply(status, Map.of("error", message), false);
    }
  }

  static final int KEY_TTL_HOURS = 24;            // longer than any client's retry window
  private static final int ATTEMPTS = 3;
  private static final Pattern STORE = Pattern.compile("ST-[A-Z]{3}-\\d{4}");
  private static final Pattern KEY = Pattern.compile("[A-Za-z0-9-]{8,64}");
  private static final Pattern ORDER_ID = Pattern.compile("ORD-\\d{4}-\\d{6}");
  private static final ObjectMapper JSON = new ObjectMapper();
  // A SecureRandom instance from new SecureRandom() is safe with SnapStart: Lambda reseeds it after a restore.
  private static final SecureRandom RANDOM = new SecureRandom();

  private final Store store;
  private final Saga saga;
  private final Clock clock;
  private final Supplier<Integer> orderNumbers;

  public PlaceOrderService(Store store, Saga saga, Clock clock, Supplier<Integer> orderNumbers) {
    this.store = store;
    this.saga = saga;
    this.clock = clock;
    this.orderNumbers = orderNumbers;
  }

  /** Six random digits, as in ORD-2026-000187, drawn per request (never during Init: see PlaceOrderHandler). */
  public static int randomOrderNumber() {
    return RANDOM.nextInt(1_000_000);
  }

  public Reply place(String storeId, String idempotencyKey, String body) {
    if (storeId == null || !STORE.matcher(storeId).matches()) {
      return Reply.error(403, "the token carries no valid custom:storeId claim");
    }
    if (idempotencyKey == null || !KEY.matcher(idempotencyKey).matches()) {
      return Reply.error(400, "an Idempotency-Key header of 8 to 64 letters, digits or hyphens is required");
    }
    OrderRequest request;
    try {
      request = OrderRequest.parse(body);
    } catch (IllegalArgumentException e) {
      return Reply.error(400, e.getMessage());
    }
    String hash = request.hash(storeId);
    Map<String, Integer> prices = store.prices(storeId, request.productIds());
    List<PricedLine> lines = new ArrayList<>();
    for (OrderRequest.Line line : request.items()) {
      Integer price = prices.get(line.productId());
      if (price == null) {
        return Reply.error(400, storeId + " does not stock " + line.productId());
      }
      lines.add(new PricedLine(line.productId(), line.qty(), price));
    }
    int totalInr = lines.stream().mapToInt(l -> l.qty() * l.priceInr()).sum();

    for (int attempt = 1; ; attempt++) {
      ZonedDateTime now = ZonedDateTime.now(clock);                // "now" is read per request, never cached
      String orderId = "ORD-%d-%06d".formatted(now.getYear(), orderNumbers.get());
      String placedAt = now.truncatedTo(ChronoUnit.SECONDS).format(DateTimeFormatter.ISO_OFFSET_DATE_TIME);
      String orderSk = "ORDER#" + now.toLocalDate() + "#" + orderId;
      NewOrder order = new NewOrder(orderId, storeId, orderSk, placedAt, totalInr, List.copyOf(lines), request.upiVpa(),
          idempotencyKey, hash, now.toEpochSecond() + KEY_TTL_HOURS * 3600L);
      try {
        store.create(order);
        return startSaga(orderId, storeId, orderSk, totalInr, placedAt, request, false);
      } catch (KeyAlreadyUsed used) {
        // EXERCISE 1: the key record already exists, so this request repeats an earlier one, or reuses its key
        //   for a different order. Compare used.record().requestHash() with hash:
        //   - different: answer 422 with Reply.error and a message that says the key was used for another order;
        //   - the same: answer exactly what the first request got. Call startSaga with the order ID, order sort key,
        //     total and placedAt FROM THE RECORD (not the new ones built above) and replayed = true. Starting the saga
        //     again is safe: the execution is named after the order, and a saga that did not start the first time
        //     (the client saw 503) starts now.
        throw new UnsupportedOperationException("EXERCISE 1 is not done: PlaceOrderService.place does not handle a repeated Idempotency-Key");
      } catch (Busy busy) {
        if (attempt == ATTEMPTS) {
          return Reply.error(503, "kl-orders is busy; retry with the same Idempotency-Key");
        }
        pause(attempt);
      }
    }
  }

  public Reply get(String storeId, String orderId) {
    if (storeId == null || !STORE.matcher(storeId).matches()) {
      return Reply.error(403, "the token carries no valid custom:storeId claim");
    }
    if (orderId == null || !ORDER_ID.matcher(orderId).matches()) {
      return Reply.error(400, "order IDs look like ORD-2026-000187");
    }
    return store.find(storeId, orderId)                          // another store's order is "not found", not "forbidden"
        .map(order -> new Reply(200, order, false))
        .orElseGet(() -> Reply.error(404, orderId + " not found for " + storeId));
  }

  /** The input of kl-order-saga: small, and only what the states need (the order itself stays in kl-orders). */
  static String sagaInput(String orderId, String storeId, String orderSk, int totalInr, OrderRequest request) {
    Map<String, Object> input = new LinkedHashMap<>();
    input.put("orderId", orderId);
    input.put("storeId", storeId);
    input.put("orderSk", orderSk);
    input.put("items", request.items().stream().map(l -> Map.of("productId", l.productId(), "qty", l.qty())).toList());
    input.put("totalInr", totalInr);
    input.put("upiVpa", request.upiVpa());
    try {
      return JSON.writeValueAsString(input);
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  private Reply startSaga(String orderId, String storeId, String orderSk, int totalInr, String placedAt,
      OrderRequest request, boolean replayed) {
    try {
      saga.start(orderId, sagaInput(orderId, storeId, orderSk, totalInr, request));
    } catch (RuntimeException e) {
      // The order is saved but nothing will reserve its stock yet. 503 tells the client to retry with the same key;
      // the retry lands in the replay branch above, which starts the saga.
      return Reply.error(503, "order " + orderId + " is saved but its saga did not start; retry with the same Idempotency-Key");
    }
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("orderId", orderId);
    body.put("status", "PLACED");
    body.put("totalInr", totalInr);
    body.put("placedAt", placedAt);
    return new Reply(201, body, replayed);
  }

  private static void pause(int attempt) {
    try {
      Thread.sleep(RANDOM.nextInt(20 << attempt));               // full jitter: 0 to 40 ms, then 0 to 80 ms
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }
}
