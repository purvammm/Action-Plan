package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;

/** The place-order saga end to end, through the gateway: one success and both compensations (steps 2 and 3). */
@Order(2)
class SagaTest {

    static String traceId;
    static String ananyasOrder;

    private static long reserved(String store, String sku) {
        return Db.count("inventory", "select reserved from stock where store_code = ? and sku = ?", store, sku);
    }

    private static List<String> sms(String orderId) {
        Instant until = Instant.now().plusSeconds(15);
        List<String> types = List.of();
        while (Instant.now().isBefore(until)) {
            types = Db.strings("notifications", "select event_type from notification where order_id = ? order by sent_at", orderId);
            if (types.size() >= 2) {
                break;
            }
            Platform.pause(200);
        }
        return types;
    }

    @Test
    @Order(1)
    void theGatewayRoutesOrdersAndProductReads() {
        var product = Http.get(Env.url("gateway") + "/api/catalogue/products/RR-SKU-0042");
        var order = Http.placeOrder("route-" + UUID.randomUUID(), "route-check", "PNQ-BANER", "RR-SKU-0042", 0, "x@upi");
        if (Checks.routes()) {
            Report.pass("gateway routes: GET /api/catalogue/products/RR-SKU-0042 -> catalogue-service (%d), POST /api/orders -> order-service (%d for quantity 0)"
                    .formatted(product.status(), order.status()));
        } else {
            Report.fail("gateway routes: GET /api/catalogue/products/RR-SKU-0042 answered %d and POST /api/orders %d: no routes yet (steps 2 and 3)"
                    .formatted(product.status(), order.status()));
        }
        assertThat(Checks.routes()).isTrue();
    }

    @Test
    @Order(2)
    void oneOrderConfirmsAndBothCompensationsWork() {
        Checks.assumeRoutes("saga through the gateway");
        String run = UUID.randomUUID().toString().substring(0, 6);
        List<String> problems = new ArrayList<>();

        double hitsBefore = Checks.metric("catalogue-service", "cache_gets_total", "cache=\"products\"", "result=\"hit\"");
        Http.get(Env.url("gateway") + "/api/catalogue/products/RR-SKU-0042");
        var product = Http.get(Env.url("gateway") + "/api/catalogue/products/RR-SKU-0042");
        double hits = Checks.metric("catalogue-service", "cache_gets_total", "cache=\"products\"", "result=\"hit\"") - hitsBefore;
        if (product.status() != 200 || new BigDecimal(product.text("price")).compareTo(new BigDecimal("30.00")) != 0 || hits < 1) {
            problems.add("product read: " + product.status() + " " + product.body() + ", cache hits " + hits);
        }

        long milkBefore = reserved("PNQ-BANER", "RR-SKU-0042");
        var ananya = Http.placeOrder("saga-" + run + "-1", "ananya-" + run, "PNQ-BANER", "RR-SKU-0042", 2, "ananya@upi");
        ananyasOrder = ananya.text("orderId");
        traceId = ananya.header("X-Trace-Id");
        String payment = ananyasOrder == null ? null
                : Db.strings("payments", "select status from payment where order_id = ?", ananyasOrder).stream().findFirst().orElse(null);
        List<String> ananyasSms = ananyasOrder == null ? List.of() : sms(ananyasOrder);
        if (ananya.status() != 201 || !"CONFIRMED".equals(ananya.text("status")) || ananya.text("total") == null
                || new BigDecimal(ananya.text("total")).compareTo(new BigDecimal("60.00")) != 0
                || reserved("PNQ-BANER", "RR-SKU-0042") - milkBefore != 2 || !"CAPTURED".equals(payment)
                || !ananyasSms.equals(List.of("OrderPlaced", "OrderConfirmed"))) {
            problems.add("Ananya: " + ananya.status() + " " + ananya.body() + ", payment " + payment + ", SMS " + ananyasSms);
        }

        long kitsBefore = reserved("BLR-HSR", "RR-SKU-0725");
        var rohan = Http.placeOrder("saga-" + run + "-2", "rohan-" + run, "BLR-HSR", "RR-SKU-0725", 3, "rohan@upi");
        String rohansOrder = rohan.text("orderId");
        long rohansPayments = rohansOrder == null ? -1 : Db.count("payments", "select count(*) from payment where order_id = ?", rohansOrder);
        if (rohan.status() != 201 || !"CANCELLED".equals(rohan.text("status")) || !"out of stock".equals(rohan.text("reason"))
                || reserved("BLR-HSR", "RR-SKU-0725") != kitsBefore || rohansPayments != 0) {
            problems.add("out of stock: " + rohan.status() + " " + rohan.body() + ", payments " + rohansPayments);
        }

        long riceBefore = reserved("HYD-GACHI", "RR-SKU-0866");
        var blocked = Http.placeOrder("saga-" + run + "-3", "meera-" + run, "HYD-GACHI", "RR-SKU-0866", 1, "blocked.payer@upi");
        String blockedOrder = blocked.text("orderId");
        String reservation = blockedOrder == null ? null
                : Db.strings("inventory", "select status from reservation where order_id = ?", blockedOrder).stream().findFirst().orElse(null);
        if (blocked.status() != 201 || !"CANCELLED".equals(blocked.text("status")) || !"payment declined".equals(blocked.text("reason"))
                || reserved("HYD-GACHI", "RR-SKU-0866") != riceBefore || !"RELEASED".equals(reservation)) {
            problems.add("declined payment: " + blocked.status() + " " + blocked.body() + ", reservation " + reservation);
        }

        if (problems.isEmpty()) {
            Report.pass("saga through the gateway: Ananya's 2 x RR-SKU-0042 CONFIRMED (\u20b960.00, 2 units reserved at PNQ-BANER, "
                    + "payment CAPTURED, 2 SMS); 3 meal kits at BLR-HSR CANCELLED, out of stock, nothing charged; a blocked UPI payer "
                    + "CANCELLED with the reservation RELEASED; the second product read came from the Valkey cache");
        } else {
            Report.fail("saga through the gateway: " + String.join("; ", problems));
        }
        assertThat(problems).isEmpty();
    }

    @Test
    @Order(3)
    void oneOrderIsOneTraceAcrossTheServices() {
        Checks.assumeRoutes("one trace per order");
        Platform platform = Platform.current();
        List<String> services = List.of("gateway", "order-service", "inventory-service", "payment-service", "notification-service");
        List<String> missing = new ArrayList<>();
        Instant until = Instant.now().plus(Duration.ofSeconds(10));
        do {
            missing.clear();
            for (String service : services) {
                try (var lines = platform.logs(service)) {
                    if (traceId == null || lines.noneMatch(line -> line.contains(traceId))) {
                        missing.add(service);
                    }
                }
            }
            Platform.pause(500);
        } while (!missing.isEmpty() && Instant.now().isBefore(until));
        if (traceId != null && missing.isEmpty()) {
            Report.pass("one trace per order: X-Trace-Id %s of %s appears in the logs of %s".formatted(traceId, ananyasOrder,
                    String.join(", ", services)));
        } else {
            Report.fail("one trace per order: trace %s not found in the logs of %s".formatted(traceId, String.join(", ", missing)));
        }
        assertThat(missing).isEmpty();
    }
}
