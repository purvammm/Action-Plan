package in.rasoirush.shop;

import in.rasoirush.shop.notification.SmsGateway;
import in.rasoirush.shop.order.OrderPlaced;
import in.rasoirush.shop.order.OrderService;
import java.math.BigDecimal;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.modulith.events.FailedEventPublications;
import org.springframework.modulith.events.ResubmissionOptions;
import org.springframework.stereotype.Component;

@Component
class RegistryDemo implements ApplicationRunner {

    private final OrderService orders;
    private final SmsGateway gateway;
    private final FailedEventPublications failed;
    private final JdbcClient jdbc;

    RegistryDemo(OrderService orders, SmsGateway gateway, FailedEventPublications failed, JdbcClient jdbc) {
        this.orders = orders;
        this.gateway = gateway;
        this.failed = failed;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        System.out.println("== 1. SMS gateway down; Ananya places RR-PNQ-2027-000123");
        gateway.setUp(false);
        orders.place(new OrderPlaced("RR-PNQ-2027-000123", "Ananya", "+919812345678", new BigDecimal("60.00")), false);
        settle();
        print();

        System.out.println("== 2. Rohan's order RR-BLR-2027-000124 fails after publishEvent");
        try {
            orders.place(new OrderPlaced("RR-BLR-2027-000124", "Rohan", "+919900112233", new BigDecimal("90.00")), true);
        } catch (IllegalStateException e) {
            System.out.println("place() threw: " + e.getMessage());
        }
        settle();
        System.out.println("publications for RR-BLR-2027-000124: " + jdbc.sql(
                "select count(*) from event_publication where serialized_event::jsonb ->> 'orderId' = ?")
                .param("RR-BLR-2027-000124").query(Long.class).single());

        System.out.println("== 3. Meera places RR-HYD-2027-000125 with a mistyped phone number");
        orders.place(new OrderPlaced("RR-HYD-2027-000125", "Meera", "+91981234", new BigDecimal("30.00")), false);
        settle();
        print();

        System.out.println("== 4. Gateway back; FailedEventPublications.resubmit(defaults)");
        gateway.setUp(true);
        failed.resubmit(ResubmissionOptions.defaults());
        settle();
        print();

        System.out.println("== 5. resubmit again: Meera's SMS fails a third time");
        failed.resubmit(ResubmissionOptions.defaults());
        settle();
        print();

        System.out.println("== 6. resubmit once more: ABANDONED is terminal, nothing runs");
        failed.resubmit(ResubmissionOptions.defaults());
        settle();
        print();
        System.out.println("sms_log rows: " + jdbc.sql("select string_agg(order_id, ', ' order by order_id) from sms_log")
                .query(String.class).single());
    }

    // @ApplicationModuleListener runs asynchronously: wait until no publication is in flight
    private void settle() throws InterruptedException {
        for (int i = 0; i < 100; i++) {
            Thread.sleep(100);
            long busy = jdbc.sql("select count(*) from event_publication where status in ('PUBLISHED', 'PROCESSING', 'RESUBMITTED')")
                    .query(Long.class).single();
            if (busy == 0) {
                return;
            }
        }
    }

    private void print() {
        jdbc.sql("""
                select serialized_event::jsonb ->> 'orderId' as order_id, listener_id, status, completion_attempts,
                       completion_date is not null as closed
                from event_publication order by publication_date, listener_id""")
                .query((rs, n) -> String.format("  %-19s %-17s %-10s attempts=%d completion_date set=%s",
                        rs.getString(1), rs.getString(2), rs.getString(3), rs.getInt(4), rs.getBoolean(5)))
                .list().forEach(System.out::println);
    }
}
