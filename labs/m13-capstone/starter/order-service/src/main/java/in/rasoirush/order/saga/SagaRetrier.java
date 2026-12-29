package in.rasoirush.order.saga;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import java.util.List;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

// Picks up sagas that wait for a retry, whose lease ran out (a request thread died with its JVM),
// or whose deadline passed. A second order-service instance skips the rows this one has claimed.
@Component
class SagaRetrier {

    private static final Logger log = LoggerFactory.getLogger(SagaRetrier.class);

    private final JdbcClient jdbc;
    private final PlaceOrderSaga saga;

    SagaRetrier(JdbcClient jdbc, PlaceOrderSaga saga, MeterRegistry meters) {
        this.jdbc = jdbc;
        this.saga = saga;
        Gauge.builder("rasoi.saga.open", () -> count("select count(*) from saga where state in "
                + "('STARTED', 'STOCK_RESERVED', 'PAYMENT_PENDING', 'COMPENSATING')"))
                .description("Sagas that have not finished").register(meters);
        Gauge.builder("rasoi.outbox.pending", () -> count("select count(*) from outbox where published_at is null"))
                .description("Events not yet relayed to Kafka").register(meters);
    }

    @Scheduled(fixedDelayString = "${rr.saga.retry-millis:500}")
    void retryDue() {
        List<String> due = jdbc.sql("""
                update saga set next_attempt_at = now() + interval '10 seconds'
                where order_id in (
                    select order_id from saga
                    where state in ('STARTED', 'STOCK_RESERVED', 'PAYMENT_PENDING', 'COMPENSATING') and next_attempt_at <= now()
                    order by next_attempt_at limit 50
                    for update skip locked)
                returning order_id""")
                .query(String.class).list();
        if (due.isEmpty()) {
            return;
        }
        log.info("driving {} waiting sagas", due.size());
        try (var drivers = Executors.newVirtualThreadPerTaskExecutor()) {
            for (String orderId : due) {
                drivers.submit(() -> {
                    try {
                        saga.drive(orderId);
                    } catch (RuntimeException e) {
                        log.warn("saga {} failed this round: {}", orderId, e.toString());
                    }
                });
            }
        }
    }

    private double count(String sql) {
        return jdbc.sql(sql).query(Long.class).single();
    }
}
