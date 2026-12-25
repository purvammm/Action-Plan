package in.rasoirush.notification;

import java.math.BigDecimal;
import java.util.UUID;
import java.util.function.BooleanSupplier;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component
class IdempotencyDemo implements ApplicationRunner {

    private final KafkaTemplate<Object, Object> kafka;
    private final SmsListeners listeners;
    private final CrashSwitch crash;
    private final JdbcClient jdbc;

    IdempotencyDemo(KafkaTemplate<Object, Object> kafka, SmsListeners listeners, CrashSwitch crash, JdbcClient jdbc) {
        this.kafka = kafka;
        this.listeners = listeners;
        this.crash = crash;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        if (crash.enabled()) {
            OrderPlaced ananya = event("RR-PNQ-2027-000123", "Ananya", "60.00");
            kafka.send("order-events", ananya.orderId(), ananya).get();
            kafka.send("order-events", ananya.orderId(), ananya).get();   // order-service retried after a timeout
            OrderPlaced rohan = event("RR-BLR-2027-000124", "Rohan", "90.00");
            kafka.send("order-events", rohan.orderId(), rohan).get();
            crash.awaitBothCommitted();
            print();
            System.out.println("-- both database transactions for offset 2 committed; halting before the offset commit");
            System.out.flush();
            Runtime.getRuntime().halt(137);                            // like kill -9 or an OOMKilled pod
        }
        long start = System.nanoTime();
        await(() -> listeners.log.size() == 2);                         // run 2: what comes back?
        System.out.printf("offset 2 came back %d s after the restart: the dead members kept the partition"
                + " until session.timeout.ms (45 s) ran out%n", (System.nanoTime() - start) / 1_000_000_000L);
        Thread.sleep(1000);                                              // nothing else arrives
        print();
        System.out.println("-- sms_log in PostgreSQL");
        jdbc.sql("select consumer, order_id, count(*) as sms from sms_log group by 1, 2 order by 1, 2")
                .query((rs, n) -> String.format("%-15s %s  %d SMS", rs.getString(1), rs.getString(2), rs.getInt(3)))
                .list().forEach(System.out::println);
    }

    private void print() {
        listeners.log.stream().sorted().forEach(System.out::println);
    }

    private static OrderPlaced event(String orderId, String customer, String total) {
        return new OrderPlaced(UUID.nameUUIDFromBytes(orderId.getBytes()).toString(), orderId, customer,
                "+919000000123", new BigDecimal(total));
    }

    private static void await(BooleanSupplier condition) throws InterruptedException {
        long deadline = System.nanoTime() + 60_000_000_000L;
        while (!condition.getAsBoolean()) {
            if (System.nanoTime() > deadline) {
                throw new IllegalStateException("timed out waiting");
            }
            Thread.sleep(50);
        }
    }
}
