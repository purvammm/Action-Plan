package in.rasoirush.order;

import in.rasoirush.order.Order.Status;
import java.time.Instant;
import java.util.List;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootApplication
public class BulkUpdateApp {

    public static void main(String[] args) {
        SpringApplication.run(BulkUpdateApp.class, args).close();
    }

    static final Instant DIWALI_MORNING = Instant.parse("2027-10-25T04:30:00Z");
    static final Instant CUTOFF = DIWALI_MORNING.plusSeconds(1800);   // unpaid for 30 minutes

    @Bean
    ApplicationRunner demo(OrderRepository orders, TransactionTemplate tx, JdbcClient jdbc) {
        return args -> {
            tx.executeWithoutResult(s -> orders.saveAll(List.of(
                    new Order("RR-PNQ-2027-000123", DIWALI_MORNING),
                    new Order("RR-PNQ-2027-000124", DIWALI_MORNING.plusSeconds(300)),
                    new Order("RR-PNQ-2027-000125", DIWALI_MORNING.plusSeconds(600)))));
            for (boolean safe : new boolean[] {false, true}) {
                jdbc.sql("update orders set status = 'PLACED', version = 0").update();
                System.out.println(safe
                        ? "== 2. bulkSetStatusSafely: version bumped, persistence context cleared"
                        : "== 1. bulkSetStatus: the persistence context goes stale");
                tx.executeWithoutResult(s -> {
                    Order loaded = orders.findByOrderNumber("RR-PNQ-2027-000123").orElseThrow();
                    System.out.println(">> packer loaded " + loaded);
                    int n = safe ? orders.bulkSetStatusSafely(Status.PLACED, Status.CANCELLED, CUTOFF)
                                 : orders.bulkSetStatus(Status.PLACED, Status.CANCELLED, CUTOFF);
                    System.out.println(">> auto-cancel job changed " + n + " rows; PostgreSQL row: " + row(jdbc));
                    Order again = orders.findByOrderNumber("RR-PNQ-2027-000123").orElseThrow();
                    System.out.println(">> findByOrderNumber again: " + again
                            + (again == loaded ? " (the same managed object)" : " (a new object)"));
                    try {
                        again.markPacked();
                        System.out.println(">> packer marks it PACKED; commit");
                    } catch (IllegalStateException e) {
                        System.out.println(">> packer refused: " + e.getMessage() + "; commit");
                    }
                });
                System.out.println(">> after commit, PostgreSQL row: " + row(jdbc));
            }
        };
    }

    static String row(JdbcClient jdbc) {
        return jdbc.sql("select status || ', version ' || version from orders where order_number = 'RR-PNQ-2027-000123'")
                .query(String.class).single();
    }
}
