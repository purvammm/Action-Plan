package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;

/**
 * After the load test, the kill loop and the faults: do the five databases and PaySetu agree? Every
 * order the platform ever took is checked, not a sample.
 */
@Order(7)
class LedgerTest {

    @Test
    void noDoubleChargeConsistentStockAndOneSmsPerEvent() {
        Checks.assumeRoutes("ledger");
        Instant until = Instant.now().plusSeconds(120);
        while (Instant.now().isBefore(until) && (Db.count("orders", "select count(*) from orders where status = 'PENDING'") > 0
                || Db.count("orders", "select count(*) from outbox where published_at is null") > 0)) {
            Platform.pause(1000);
        }
        List<String> problems = new ArrayList<>();
        Map<String, String> status = new HashMap<>();
        for (var row : Db.rows("orders", "select order_id, status from orders")) {
            status.put((String) row.get("order_id"), (String) row.get("status"));
        }
        long stuck = status.values().stream().filter("PENDING"::equals).count();
        long confirmed = status.values().stream().filter("CONFIRMED"::equals).count();

        // Money: PaySetu's journal against payment-service against the orders
        var charges = PaySetu.charges();
        Map<String, String> payments = new HashMap<>();
        for (var row : Db.rows("payments", "select order_id, status, charge_id from payment")) {
            payments.put((String) row.get("order_id"), (String) row.get("status"));
        }
        long capturedForCancelled = 0;
        long confirmedWithoutCapture = 0;
        for (var order : status.entrySet()) {
            String payment = payments.get(order.getKey());
            if (order.getValue().equals("CONFIRMED") && !"CAPTURED".equals(payment)) {
                confirmedWithoutCapture++;
            }
            if (order.getValue().equals("CANCELLED") && "CAPTURED".equals(payment)) {
                capturedForCancelled++;
            }
        }
        long charged = charges.keys().values().stream().mapToLong(java.util.Set::size).sum();
        if (charges.doubleCharged() > 0 || capturedForCancelled > 0 || confirmedWithoutCapture > 0) {
            problems.add("%d orders charged under two keys, %d cancelled but captured, %d confirmed without a capture"
                    .formatted(charges.doubleCharged(), capturedForCancelled, confirmedWithoutCapture));
        }

        // Stock: reserved equals the sum of live reservations; every confirmed order holds exactly one
        long badRows = Db.count("inventory", """
                select count(*) from stock s left join (
                    select store_code, sku, sum(quantity) as held from reservation where status = 'RESERVED' group by store_code, sku
                ) r using (store_code, sku)
                where s.reserved <> coalesce(r.held, 0) or s.reserved > s.on_hand""");
        long stockRows = Db.count("inventory", "select count(*) from stock");
        Map<String, String> reservations = new HashMap<>();
        for (var row : Db.rows("inventory", "select order_id, status from reservation")) {
            reservations.put((String) row.get("order_id"), (String) row.get("status"));
        }
        long mismatched = status.entrySet().stream().filter(o -> o.getValue().equals("CONFIRMED")
                ? !"RESERVED".equals(reservations.get(o.getKey())) : o.getValue().equals("CANCELLED")
                        && "RESERVED".equals(reservations.get(o.getKey()))).count();
        if (badRows > 0 || mismatched > 0) {
            problems.add("%d stock rows disagree with their reservations, %d orders disagree with their reservation".formatted(badRows, mismatched));
        }

        // Events: every relayed event produced exactly one SMS, and no SMS lacks an event
        List<String> events = Db.strings("orders", "select event_id::text from outbox");
        List<String> sent = Db.strings("notifications", "select event_id::text from notification");
        var missing = new java.util.HashSet<>(events);
        sent.forEach(missing::remove);
        var unknown = new java.util.HashSet<>(sent);
        events.forEach(unknown::remove);
        if (!missing.isEmpty() || !unknown.isEmpty() || stuck > 0) {
            problems.add("%d events without an SMS, %d SMS without an event, %d orders still PENDING".formatted(missing.size(), unknown.size(), stuck));
        }

        BigDecimal value = Db.rows("payments", "select coalesce(sum(amount), 0) as v from payment where status = 'CAPTURED'")
                .getFirst().values().stream().map(v -> (BigDecimal) v).findFirst().orElse(BigDecimal.ZERO);
        if (problems.isEmpty()) {
            Report.pass("ledger: %s orders (%s confirmed, %s cancelled), 0 stuck; 0 double charges: PaySetu took %s charges, one key per order, "
                    .formatted(Report.n(status.size()), Report.n(confirmed), Report.n(status.size() - confirmed - stuck), Report.n(charged))
                    + "\u20b9%s captured; stock consistent in %d of %d rows; %s events relayed, each sent as exactly one SMS"
                    .formatted(String.format(java.util.Locale.ROOT, "%,.2f", value), stockRows, stockRows, Report.n(events.size())));
        } else {
            Report.fail("ledger: " + String.join("; ", problems));
        }
        assertThat(problems).isEmpty();
    }
}
