package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;

/**
 * The three faults of the M11 chaos script, against the running platform: a relay that crashes after
 * Kafka acknowledged its batch, the same message delivered twice at every hop, and a PaySetu timeout.
 * None of them may charge twice or leave stock inconsistent (A13).
 */
@Order(6)
class FaultScenariosTest {

    private final String run = UUID.randomUUID().toString().substring(0, 6);

    /** Places an order, retrying with the same key while the platform is down; returns its order ID. */
    private static String place(String key, String customer, String store, String sku, String vpa) {
        Instant until = Instant.now().plusSeconds(90);
        while (Instant.now().isBefore(until)) {
            var response = Http.placeOrder(key, customer, store, sku, 1, vpa);
            if (response.status() >= 200 && response.status() < 300) {
                return response.text("orderId");
            }
            Platform.pause(300);
        }
        throw new IllegalStateException(key + " was never accepted");
    }

    private static boolean await(Duration timeout, java.util.function.BooleanSupplier condition) {
        Instant until = Instant.now().plus(timeout);
        while (Instant.now().isBefore(until)) {
            if (condition.getAsBoolean()) {
                return true;
            }
            Platform.pause(250);
        }
        return condition.getAsBoolean();
    }

    @Test
    @Order(1)
    void aRelayCrashPublishesTwiceAndNotifiesOnce() throws Exception {
        Checks.assumeRoutes("chaos, relay crash");
        Platform platform = Platform.current();
        var armed = Http.post(Env.url("order-service") + "/chaos/relay-crash", "");
        if (armed.status() != 200) {
            Report.fail("chaos, relay crash: order-service answered %d to POST /chaos/relay-crash; start it with rr.chaos.enabled=true"
                    .formatted(armed.status()));
            assertThat(armed.status()).isEqualTo(200);
        }
        var orders = new ConcurrentLinkedQueue<String>();
        try (var customers = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 1; i <= 5; i++) {
                int n = i;
                customers.submit(() -> orders.add(place("relay-" + run + "-" + n, "relay-" + run + "-" + n, "PNQ-BANER", "RR-SKU-0230",
                        "rohan@upi")));
                Platform.pause(100);
            }
            boolean died = await(Duration.ofSeconds(30), () -> !platform.running("order-service"));
            Instant restart = Instant.now();
            platform.start("order-service");
            platform.awaitReady("order-service", Duration.ofSeconds(90));
            assertThat(died).as("order-service halted").isTrue();
            Report.write("relay-crash.txt", List.of("order-service restarted at " + restart), false);
        }
        String in = orders.stream().map(o -> "'" + o + "'").collect(Collectors.joining(","));
        boolean drained = await(Duration.ofSeconds(60), () -> Db.count("orders",
                "select count(*) from outbox where aggregate_id in (" + in + ") and published_at is null") == 0
                && Db.count("orders", "select count(*) from orders where order_id in (" + in + ") and status = 'PENDING'") == 0);
        long events = Db.count("orders", "select count(*) from outbox where aggregate_id in (" + in + ")");
        await(Duration.ofSeconds(30), () -> Db.count("notifications", "select count(*) from notification where order_id in (" + in + ")") >= events);
        var records = Kafka.events(orders);
        long distinct = records.stream().map(Kafka.Event::eventId).distinct().count();
        long sms = Db.count("notifications", "select count(*) from notification where order_id in (" + in + ")");
        long confirmed = Db.count("orders", "select count(*) from orders where order_id in (" + in + ") and status = 'CONFIRMED'");
        boolean ok = drained && records.size() > distinct && distinct == events && sms == events && confirmed == 5;
        String numbers = "%d records on order-events for %d events (%d published twice), %d SMS, %d of 5 orders CONFIRMED"
                .formatted(records.size(), events, records.size() - distinct, sms, confirmed);
        if (ok) {
            Report.pass("chaos, relay crash: order-service halted after Kafka acknowledged a batch and before marking it published; "
                    + "after the restart the relay sent it again: " + numbers + ", none twice");
        } else {
            Report.fail("chaos, relay crash: " + numbers + (drained ? "" : "; the outbox did not drain"));
        }
        assertThat(ok).isTrue();
    }

    @Test
    @Order(2)
    void aDuplicateAtEveryHopChangesNothing() throws Exception {
        Checks.assumeRoutes("chaos, duplicate delivery");
        String key = "dup-" + run;
        String customer = "ananya-dup-" + run;
        List<Integer> statuses = new ArrayList<>();
        Set<String> ids = new java.util.HashSet<>();
        for (int i = 0; i < 3; i++) {                                        // the app retried a POST it never heard back from
            var response = Http.placeOrder(key, customer, "PNQ-BANER", "RR-SKU-0311", 1, "ananya@upi");
            statuses.add(response.status());
            ids.add(response.text("orderId"));
        }
        String orderId = ids.iterator().next();
        long reservedBefore = Db.count("inventory", "select reserved from stock where store_code = 'PNQ-BANER' and sku = 'RR-SKU-0311'");
        int chargesBefore = PaySetu.charges().calls(orderId);

        var payment = Http.post(Env.url("payment-service") + "/payments",          // order-service retried after a lost response
                "{\"orderId\": \"%s\", \"vpa\": \"ananya@upi\", \"amount\": 45.00}".formatted(orderId), "Idempotency-Key", orderId);
        var reservation = Http.post(Env.url("inventory-service") + "/stores/PNQ-BANER/reservations",
                "{\"orderId\": \"%s\", \"sku\": \"RR-SKU-0311\", \"quantity\": 1}".formatted(orderId));
        var confirmed = Db.rows("orders", "select event_id::text as id, payload::text as payload from outbox "
                + "where aggregate_id = ? and event_type = 'OrderConfirmed'", orderId).getFirst();
        Kafka.redeliver(orderId, String.valueOf(confirmed.get("id")), "OrderConfirmed", String.valueOf(confirmed.get("payload")));
        Platform.pause(3000);

        long orders = Db.count("orders", "select count(*) from orders where idempotency_key = ?", key);
        long reservedAfter = Db.count("inventory", "select reserved from stock where store_code = 'PNQ-BANER' and sku = 'RR-SKU-0311'");
        var charges = PaySetu.charges();
        long sms = Db.count("notifications", "select count(*) from notification where order_id = ? and event_type = 'OrderConfirmed'", orderId);
        boolean ok = ids.size() == 1 && orders == 1 && statuses.equals(List.of(201, 200, 200))
                && payment.status() == 200 && "true".equals(payment.header("Idempotent-Replayed")) && charges.calls(orderId) == chargesBefore
                && charges.charges(orderId) == 1 && reservation.status() == 200 && reservedAfter == reservedBefore && sms == 1;
        String numbers = "3 identical POSTs -> %s, %d order; the payment command again -> %d %s, PaySetu calls %d -> %d; "
                .formatted(statuses, orders, payment.status(), "true".equals(payment.header("Idempotent-Replayed")) ? "replayed" : "NOT replayed",
                        chargesBefore, charges.calls(orderId))
                + "the reservation again -> %d, reserved %d -> %d; OrderConfirmed delivered again -> %d SMS"
                .formatted(reservation.status(), reservedBefore, reservedAfter, sms);
        if (ok) {
            Report.pass("chaos, duplicate delivery: " + numbers);
        } else {
            Report.fail("chaos, duplicate delivery: " + numbers);
        }
        assertThat(ok).isTrue();
    }

    @Test
    @Order(3)
    void aPaymentTimeoutChargesOnce() {
        Checks.assumeRoutes("chaos, payment timeout");
        PaySetu.resetScenarios();                                              // Meera's next charge takes PaySetu 2.5 s
        long reservedBefore = Db.count("inventory", "select reserved from stock where store_code = 'HYD-GACHI' and sku = 'RR-SKU-0042'");
        Instant sent = Instant.now();
        var response = Http.placeOrder("timeout-" + run, "meera-" + run, "HYD-GACHI", "RR-SKU-0042", 1, "meera@upi");
        double answeredAfter = Duration.between(sent, Instant.now()).toMillis() / 1000.0;
        String orderId = response.text("orderId");
        boolean done = orderId != null && await(Duration.ofSeconds(30),
                () -> "CONFIRMED".equals(Http.get(Env.url("gateway") + "/api/orders/" + orderId).text("status")));
        double confirmedAfter = Duration.between(sent, Instant.now()).toMillis() / 1000.0;
        var charges = PaySetu.charges();
        var payment = orderId == null ? List.<java.util.Map<String, Object>>of()
                : Db.rows("payments", "select status, attempts from payment where order_id = ?", orderId);
        long reservedAfter = Db.count("inventory", "select reserved from stock where store_code = 'HYD-GACHI' and sku = 'RR-SKU-0042'");
        boolean ok = response.status() == 202 && "PENDING".equals(response.text("status")) && done && charges.calls(orderId) >= 2
                && charges.charges(orderId) == 1 && payment.size() == 1 && "CAPTURED".equals(payment.getFirst().get("status"))
                && reservedAfter - reservedBefore == 1;
        String numbers = String.format(Locale.ROOT, "the order answered %d %s after %.1f s (payment-service waits 1 s for PaySetu); CONFIRMED %.1f s after it was sent; "
                + "PaySetu got %d calls with %d Idempotency-Key, payment rows %d (%s), stock reserved +%d", response.status(),
                response.text("status"), answeredAfter, confirmedAfter, charges.calls(orderId), charges.charges(orderId), payment.size(),
                payment.isEmpty() ? "none" : payment.getFirst().get("status") + ", " + payment.getFirst().get("attempts") + " attempts",
                reservedAfter - reservedBefore);
        if (ok) {
            Report.pass("chaos, payment timeout: " + numbers + ": charged once");
        } else {
            Report.fail("chaos, payment timeout: " + numbers);
        }
        assertThat(ok).isTrue();
    }
}
