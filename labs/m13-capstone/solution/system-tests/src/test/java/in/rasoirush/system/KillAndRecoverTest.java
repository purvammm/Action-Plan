package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;

/**
 * P4's chaos criterion: killing any one service loses no orders and the platform recovers within 60 s.
 * Orders flow through the gateway the whole time; each service in turn is killed with SIGKILL and
 * started again after an outage, the way an orchestrator would restart a crashed container.
 */
@Order(5)
class KillAndRecoverTest {

    record Recovery(String service, Instant killed, Duration recovered, long ordersDuring) {}

    @Test
    void killEachServiceInTurnWhileOrdersFlow() {
        Checks.assumeRoutes("chaos, kill and recover");
        Platform platform = Platform.current();
        Duration outage = Duration.ofSeconds(Env.integer("RR_CHAOS_OUTAGE_SECONDS", 5));
        int rate = Env.integer("RR_CHAOS_RATE", 10);
        List<Recovery> recoveries = new ArrayList<>();
        OrderStream stream = OrderStream.start(rate);
        try (stream) {
            Platform.pause(3000);
            for (String service : Env.SERVICES) {
                Instant killed = Instant.now();
                platform.kill(service);
                Platform.pause(outage.toMillis());
                platform.start(service);
                platform.awaitReady(service, Duration.ofSeconds(90));
                OrderStream.probe("probe-" + service, Duration.ofSeconds(90));   // a new order is confirmed and notified
                Duration recovered = Duration.between(killed, Instant.now());
                recoveries.add(new Recovery(service, killed, recovered, stream.acceptedBetween(killed, killed.plus(recovered))));
            }
        }

        // Every accepted order must finish: the sagas that waited during an outage complete in the background.
        String like = stream.run() + "-%";
        Instant until = Instant.now().plusSeconds(120);
        long open = -1;
        while (Instant.now().isBefore(until) && open != 0) {
            open = Db.count("orders", "select count(*) from orders where idempotency_key like ? and status = 'PENDING'", like);
            Platform.pause(1000);
        }
        long inDatabase = Db.count("orders", "select count(*) from orders where idempotency_key like ?", like);
        long confirmed = Db.count("orders", "select count(*) from orders where idempotency_key like ? and status = 'CONFIRMED'", like);
        int accepted = stream.placed().size();
        long lost = stream.gaveUp() + stream.refused().size() + open + Math.abs(inDatabase - accepted);

        List<String> csv = new ArrayList<>(List.of("service,killed_at,recovered_s,orders_accepted_meanwhile"));
        recoveries.forEach(r -> csv.add("%s,%s,%.1f,%d".formatted(r.service(), r.killed(), r.recovered().toMillis() / 1000.0,
                r.ordersDuring())));
        Report.write("kill-recover.csv", csv, false);
        double slowest = recoveries.stream().mapToDouble(r -> r.recovered().toMillis() / 1000.0).max().orElse(0);
        double fastest = recoveries.stream().mapToDouble(r -> r.recovered().toMillis() / 1000.0).min().orElse(0);
        String detail = recoveries.stream().map(r -> String.format(Locale.ROOT, "%s %.1f s", r.service(), r.recovered().toMillis() / 1000.0))
                .reduce((a, b) -> a + ", " + b).orElse("");

        if (recoveries.size() < Env.SERVICES.size()) {
            Report.fail("chaos, kill and recover: %d of 6 services killed and restarted (step 6); %d orders placed meanwhile, %d lost"
                    .formatted(recoveries.size(), stream.started(), lost));
        } else if (lost == 0 && slowest <= 60) {
            Report.pass(String.format(Locale.ROOT, "chaos, kill and recover: each of the 6 services killed in turn (SIGKILL, restarted after %d s) "
                    + "while %d orders/s flowed: %s orders accepted, %s confirmed, 0 lost or duplicated (%s client retries); "
                    + "recovery %.1f to %.1f s, limit 60 s (%s)", outage.toSeconds(), rate, Report.n(accepted), Report.n(confirmed),
                    Report.n(stream.retries()), fastest, slowest, detail));
        } else {
            Report.fail(String.format(Locale.ROOT, "chaos, kill and recover: %d lost (%d never accepted, %d refused, %d unfinished, %d in the database for %d accepted); "
                    + "recovery up to %.1f s (%s)", lost, stream.gaveUp(), stream.refused().size(), open, inDatabase, accepted, slowest, detail));
        }
        assertThat(recoveries).hasSize(Env.SERVICES.size());
        assertThat(lost).isZero();
        assertThat(slowest).isLessThanOrEqualTo(60);
    }
}
