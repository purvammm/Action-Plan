package com.kiranaloop.orders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.kiranaloop.orders.PlaceOrderService.Busy;
import com.kiranaloop.orders.PlaceOrderService.KeyAlreadyUsed;
import com.kiranaloop.orders.PlaceOrderService.KeyRecord;
import com.kiranaloop.orders.PlaceOrderService.NewOrder;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;

/** The service against an in-memory kl-orders and saga, so every branch runs without AWS. */
class PlaceOrderServiceTest {
  static final String BODY = OrderRequestTest.BODY;
  static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-26T05:00:00Z"), ZoneId.of("Asia/Kolkata"));

  /** Behaves like the transaction: both items only if neither exists, else KeyAlreadyUsed or Busy. */
  static final class FakeStore implements PlaceOrderService.Store {
    final Map<String, NewOrder> orders = new LinkedHashMap<>();
    final Map<String, KeyRecord> keys = new HashMap<>();
    int conflictsToThrow;

    public Map<String, Integer> prices(String storeId, Collection<String> productIds) {
      return Map.of("PR-ATTA-5KG", 310, "PR-TOOR-1KG", 160);
    }

    public void create(NewOrder o) {
      if (conflictsToThrow > 0) {
        conflictsToThrow--;
        throw new Busy("TransactionConflict");
      }
      KeyRecord first = keys.get(o.idempotencyKey());
      if (first != null) {
        throw new KeyAlreadyUsed(first);
      }
      orders.put(o.orderId(), o);
      keys.put(o.idempotencyKey(), new KeyRecord(o.orderId(), o.orderSk(), o.requestHash(), o.totalInr(), o.placedAt()));
    }

    public Optional<Map<String, Object>> find(String storeId, String orderId) {
      NewOrder o = orders.get(orderId);
      return o == null || !o.storeId().equals(storeId) ? Optional.empty() : Optional.of(Map.of("orderId", orderId, "status", "PLACED"));
    }
  }

  static final class FakeSaga implements PlaceOrderService.Saga {
    final List<String> started = new ArrayList<>();
    int failuresToThrow;

    public void start(String orderId, String inputJson) {
      if (failuresToThrow > 0) {
        failuresToThrow--;
        throw new IllegalStateException("Step Functions unavailable");
      }
      started.add(orderId + " " + inputJson);
    }
  }

  final FakeStore store = new FakeStore();
  final FakeSaga saga = new FakeSaga();
  final AtomicInteger numbers = new AtomicInteger(187);
  final PlaceOrderService service = new PlaceOrderService(store, saga, CLOCK, numbers::getAndIncrement);

  @Test
  void placesAnOrderPricesItOnTheServerAndStartsTheSaga() {
    var reply = service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY);
    assertEquals(201, reply.status());
    assertEquals("ORD-2026-000187", reply.body().get("orderId"));
    assertEquals(2 * 310 + 5 * 160, reply.body().get("totalInr"));
    assertEquals("ORDER#2026-12-26#ORD-2026-000187", store.orders.get("ORD-2026-000187").orderSk());
    assertEquals(1, saga.started.size());
    assertTrue(saga.started.get(0).startsWith("ORD-2026-000187 {\"orderId\":\"ORD-2026-000187\",\"storeId\":\"ST-PUN-0042\""));
    assertFalse(reply.replayed());
  }

  @Test
  void refusesRequestsWithoutAKeyOrAStoreClaim() {
    assertEquals(400, service.place("ST-PUN-0042", null, BODY).status());
    assertEquals(403, service.place(null, "a1b2c3d4-0042", BODY).status());
    assertEquals(400, service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY.replace("PR-TOOR-1KG", "PR-GHEE-1L")).status());
    assertTrue(store.orders.isEmpty());
  }

  @Disabled("EXERCISE 1: delete this line when PlaceOrderService handles a repeated key")
  @Test
  void aRetryWithTheSameKeyReturnsTheSameOrderAndWritesNothingNew() {
    var first = service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY);
    var retry = service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY);
    assertEquals(201, retry.status());
    assertEquals(first.body(), retry.body());
    assertTrue(retry.replayed());
    assertEquals(1, store.orders.size());
    assertEquals(2, saga.started.size());                        // started again: harmless, the name is the order ID
    assertEquals(saga.started.get(0), saga.started.get(1));      // and with exactly the same input
  }

  @Disabled("EXERCISE 1: delete this line when PlaceOrderService handles a repeated key")
  @Test
  void theSameKeyWithADifferentOrderIs422() {
    service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY);
    var changed = service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY.replace("\"qty\":2", "\"qty\":20"));
    assertEquals(422, changed.status());
    assertEquals(1, store.orders.size());
  }

  @Disabled("EXERCISE 1: delete this line when PlaceOrderService handles a repeated key")
  @Test
  void ifTheSagaDoesNotStartTheClientGets503AndItsRetryStartsIt() {
    saga.failuresToThrow = 1;
    var first = service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY);
    assertEquals(503, first.status());
    assertEquals(1, store.orders.size());                        // the order is saved
    var retry = service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY);
    assertEquals(201, retry.status());
    assertEquals("ORD-2026-000187", retry.body().get("orderId"));
    assertEquals(1, saga.started.size());
  }

  @Test
  void aTransactionConflictIsRetriedWithANewOrderId() {
    store.conflictsToThrow = 2;
    var reply = service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY);
    assertEquals(201, reply.status());
    assertEquals("ORD-2026-000189", reply.body().get("orderId"));
    store.conflictsToThrow = 3;
    assertEquals(503, service.place("ST-PUN-0042", "e5f6a7b8-0042", BODY).status());
  }

  @Test
  void anotherStoresOrderIsNotFound() {
    service.place("ST-PUN-0042", "a1b2c3d4-0042", BODY);
    assertEquals(200, service.get("ST-PUN-0042", "ORD-2026-000187").status());
    assertEquals(404, service.get("ST-HYD-0019", "ORD-2026-000187").status());
    assertEquals(400, service.get("ST-PUN-0042", "187").status());
  }
}
