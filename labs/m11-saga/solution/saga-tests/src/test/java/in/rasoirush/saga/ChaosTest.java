package in.rasoirush.saga;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

import io.opentelemetry.sdk.trace.data.SpanData;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

/**
 * The chaos run: 1,000 orders (rr.chaos.orders) through the saga while every outbox relay crashes after
 * Kafka's acknowledgement on every 7th batch, about one record in ten is delivered twice, PaySetu answers
 * some charges after the 1 s timeout, some only by a late webhook, and declines others. Then SQL decides:
 * nobody charged twice, stock and reservations agree, every order final, every outbox drained, and each
 * order is one connected trace.
 */
@Order(4)
@ExtendWith(RasoiRushExtension.class)
class ChaosTest {

    private static final int ORDERS = Integer.getInteger("rr.chaos.orders", 1000);
    private static final Set<String> FINAL = Set.of("COMPLETED", "CANCELLED", "REFUNDED");

    record Placed(String orderId, String store, String sku, int quantity, String vpa, Traces.Injected trace) {}

    @Test
    void chaosLeavesNoDoubleChargeAndConsistentStock(RasoiRush rr) throws Exception {
        rr.quiet();
        // Known stock, the same on every run: 5,000 of everything, 20 meal kits at Gachibowli.
        rr.db(rr.inventory).sql("""
                update stock s set on_hand = case when store = 'HYD-GACHI' and sku = 'RR-SKU-0725' then 20 else 5000 end,
                    reserved = coalesce((select sum(quantity) from reservation r
                                         where r.store = s.store and r.sku = s.sku and r.status = 'RESERVED'), 0)""").update();
        Map<String, int[]> stockBefore = stock(rr);
        Spans.FINISHED.clear();
        int crashesBefore = rr.relayCrashes(), resentBefore = rr.relayResentRows(), slowBefore = rr.paySetu.slowAnswers.get();
        int pendingBefore = rr.paySetu.pendingAnswers.get(), declinesBefore = rr.paySetu.declines.get();

        List<Placed> placed = new ArrayList<>();
        for (int i = 1; i <= ORDERS; i++) {
            placed.add(order(i));
        }
        long started = System.nanoTime();
        rr.relayCrashEvery(7);
        Map<String, Integer> statuses = new HashMap<>();
        try (Duplicator duplicates = new Duplicator(rr.infra.kafka(), 10);
             ExecutorService checkout = Executors.newFixedThreadPool(8)) {
            for (Placed p : placed) {
                checkout.submit(() -> {
                    int status = rr.place(p.orderId(), "Ananya", p.vpa(), p.store(), p.sku(), p.quantity(), p.trace().traceparent());
                    synchronized (statuses) {
                        statuses.merge(String.valueOf(status), 1, Integer::sum);
                    }
                });
            }
            checkout.shutdown();
            checkout.awaitTermination(5, TimeUnit.MINUTES);
            List<String> ids = placed.stream().map(Placed::orderId).toList();
            Wait.until(Duration.ofMinutes(5), () -> notFinal(rr, ids) == 0 && rr.pendingOutboxRows() == 0 && rr.paySetu.webhooksDue.get() == 0);
            rr.relayCrashEvery(0);
            Thread.sleep(3000);                                    // late copies and webhooks land; spans are exported
            duplicates.stop();
            report("duplicates_injected", duplicates.copies());
            report("duplicates_by_topic", duplicates.byTopic().toString().replace(",", ";"));
        }
        double seconds = (System.nanoTime() - started) / 1e9;
        List<String> ids = placed.stream().map(Placed::orderId).toList();

        // 1. Every order in a final state, the order row agreeing with its saga.
        Map<String, String> sagas = new HashMap<>();
        rr.db(rr.order).sql("select order_id, state from saga where order_id = any(?)").param(ids.toArray(String[]::new))
                .query((rs, n) -> sagas.put(rs.getString(1), rs.getString(2))).list();
        Map<String, String> orderStatus = new HashMap<>();
        rr.db(rr.order).sql("select order_id, status from orders where order_id = any(?)").param(ids.toArray(String[]::new))
                .query((rs, n) -> orderStatus.put(rs.getString(1), rs.getString(2))).list();
        long notFinal = ids.stream().filter(id -> !FINAL.contains(sagas.get(id))).count();
        long statusMismatch = ids.stream().filter(id -> !("COMPLETED".equals(sagas.get(id)) ? "CONFIRMED" : "CANCELLED")
                .equals(orderStatus.get(id))).count();

        // 2. No double charge: what PaySetu moved, per order, against the saga's outcome.
        long chargedTwice = ids.stream().filter(id -> rr.paySetu.debitsFor(id) > 1).count();
        long refundedTwice = ids.stream().filter(id -> rr.paySetu.refundsFor(id) > 1).count();
        long moneyWrong = ids.stream().filter(id -> {
            int net = rr.paySetu.debitsFor(id) - rr.paySetu.refundsFor(id);
            return net != ("COMPLETED".equals(sagas.get(id)) ? 1 : 0);
        }).count();

        // 3. Stock and reservations agree: per store and SKU, and per order.
        Map<String, String> reservations = new HashMap<>();
        rr.db(rr.inventory).sql("select order_id, status from reservation where order_id = any(?)").param(ids.toArray(String[]::new))
                .query((rs, n) -> reservations.put(rs.getString(1), rs.getString(2))).list();
        long reservationWrong = ids.stream().filter(id -> {
            String r = reservations.getOrDefault(id, "none");
            return "COMPLETED".equals(sagas.get(id)) ? !r.equals("CONFIRMED") : !(r.equals("RELEASED") || r.equals("REJECTED"));
        }).count();
        Map<String, int[]> stockAfter = stock(rr);
        Map<String, Integer> sold = new HashMap<>();
        for (Placed p : placed) {
            if ("CONFIRMED".equals(reservations.get(p.orderId()))) {
                sold.merge(p.store() + "/" + p.sku(), p.quantity(), Integer::sum);
            }
        }
        long stockRowsWrong = stockBefore.keySet().stream().filter(row -> {
            int[] before = stockBefore.get(row), after = stockAfter.get(row);
            return before[0] - after[0] != sold.getOrDefault(row, 0) || after[1] != before[1];
        }).count();

        // 4. One connected trace per order.
        Map<String, List<SpanData>> traces = Traces.byTrace(List.copyOf(Spans.FINISHED));
        long connected = placed.stream().filter(p -> {
            Traces.Verdict v = Traces.verdict(p.trace(), traces.get(p.trace().traceId()));
            boolean paid = !"REJECTED".equals(reservations.get(p.orderId()));
            return v.connected() && v.services().containsAll(paid ? Set.of("order-service", "inventory-service", "payment-service")
                    : Set.of("order-service", "inventory-service"));
        }).count();
        Set<String> traceIds = placed.stream().map(p -> p.trace().traceId()).collect(Collectors.toSet());
        long stray = Traces.stray(List.copyOf(Spans.FINISHED), traceIds);
        Traces.strays(List.copyOf(Spans.FINISHED), traceIds).stream().limit(10).forEach(s -> System.out.println(">>   outside: " + s));

        Map<String, Long> outcomes = ids.stream().collect(Collectors.groupingBy(id -> String.valueOf(sagas.get(id)), Collectors.counting()));
        long compensations = rr.db(rr.order).sql("select count(*) from saga_log where order_id = any(?) and to_state = 'COMPENSATING'")
                .param(ids.toArray(String[]::new)).query(Long.class).single();
        long outOfStock = reservations.values().stream().filter("REJECTED"::equals).count();
        report("orders", ORDERS);
        report("http_statuses", new java.util.TreeMap<>(statuses).toString().replace(",", ";"));
        report("seconds", String.format("%.0f", seconds));
        report("relay_crashes", rr.relayCrashes() - crashesBefore);
        report("relay_rows_resent", rr.relayResentRows() - resentBefore);
        report("payment_timeouts", rr.paySetu.slowAnswers.get() - slowBefore);
        report("payments_pending", rr.paySetu.pendingAnswers.get() - pendingBefore);
        report("payments_declined", rr.paySetu.declines.get() - declinesBefore);
        report("out_of_stock", outOfStock);
        report("compensations", compensations);
        report("completed", outcomes.getOrDefault("COMPLETED", 0L));
        report("cancelled", outcomes.getOrDefault("CANCELLED", 0L));
        report("refunded", outcomes.getOrDefault("REFUNDED", 0L));
        report("not_final", notFinal);
        report("status_mismatch", statusMismatch);
        report("charged_twice", chargedTwice);
        report("refunded_twice", refundedTwice);
        report("money_wrong", moneyWrong);
        report("reservation_wrong", reservationWrong);
        report("stock_rows", stockBefore.size());
        report("stock_rows_wrong", stockRowsWrong);
        report("outbox_pending", rr.pendingOutboxRows());
        report("traces_connected", connected);
        report("trace_stray_spans", stray);

        SoftAssertions soft = new SoftAssertions();
        soft.assertThat(notFinal).as("orders not in a final state").isZero();
        soft.assertThat(statusMismatch).as("orders whose status disagrees with their saga").isZero();
        soft.assertThat(chargedTwice).as("orders PaySetu debited more than once").isZero();
        soft.assertThat(refundedTwice).as("orders refunded more than once").isZero();
        soft.assertThat(moneyWrong).as("orders whose money does not match their outcome").isZero();
        soft.assertThat(reservationWrong).as("orders whose reservation does not match their outcome").isZero();
        soft.assertThat(stockRowsWrong).as("store/SKU rows where stock and reservations disagree").isZero();
        soft.assertThat(rr.pendingOutboxRows()).as("unpublished outbox rows").isZero();
        soft.assertThat(connected).as("orders that are one connected trace").isEqualTo(ORDERS);
        soft.assertAll();
    }

    /** The order mix, decided by the order's number, so every run injects the same faults. */
    private static Placed order(int i) {
        String[][] stores = { { "PNQ", "PNQ-BANER" }, { "BLR", "BLR-HSR" }, { "HYD", "HYD-GACHI" }, { "PNQ", "PNQ-KOTHRUD" } };
        String[] store = stores[i % 4];
        String sku = List.of("RR-SKU-0042", "RR-SKU-0107", "RR-SKU-0230", "RR-SKU-0311").get(i % 4 == 0 ? (i / 4) % 4 : i % 4);
        int quantity = 1 + i % 3;
        if (i % 30 == 5) {                                          // meal kits at Gachibowli: 20 in stock
            store = stores[2];
            sku = "RR-SKU-0725";
            quantity = 1;
        }
        String vpa = i % 20 == 3 ? "slow.payer@upi"
                : i % 25 == 7 ? "late.payer@upi"
                : i % 50 == 11 ? "very.late.payer@upi"
                : i % 40 == 17 ? "blocked.payer@upi"
                : "ananya@upi";
        return new Placed(Orders.next(store[0]), store[1], sku, quantity, vpa, Traces.newTrace());
    }

    private static long notFinal(RasoiRush rr, List<String> ids) {
        return ids.size() - rr.db(rr.order).sql("select count(*) from saga where order_id = any(?) and state in ('COMPLETED', 'CANCELLED', 'REFUNDED')")
                .param(ids.toArray(String[]::new)).query(Long.class).single();
    }

    private static Map<String, int[]> stock(RasoiRush rr) {
        Map<String, int[]> rows = new LinkedHashMap<>();
        rr.db(rr.inventory).sql("select store, sku, on_hand, reserved from stock order by store, sku")
                .query((rs, n) -> rows.put(rs.getString(1) + "/" + rs.getString(2), new int[] { rs.getInt(3), rs.getInt(4) })).list();
        return rows;
    }

    private static void report(String key, Object value) {
        System.out.println(">> chaos " + key + " = " + value);
        LabReport.put("chaos_" + key, value);
    }
}
