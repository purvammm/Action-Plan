package in.rasoirush.order;

import in.rasoirush.inventory.ReservationListener;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class OutboxDemo implements ApplicationRunner {

    private final OrderService orders;
    private final OutboxRelay relay;
    private final JdbcClient jdbc;

    OutboxDemo(OrderService orders, OutboxRelay relay, JdbcClient jdbc) {
        this.orders = orders;
        this.relay = relay;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        System.out.println("== 1. Dual write: RR-PNQ-2027-000123 has an unknown SKU, so its transaction rolls back");
        try {
            orders.placeWithDualWrite("RR-PNQ-2027-000123", "RR-SKU-9999", 2);
        } catch (Exception e) {
            System.out.println("  place failed: " + e.getClass().getSimpleName());
        }
        awaitSeen(1);
        System.out.println("  orders row for RR-PNQ-2027-000123: " + count("orders", "RR-PNQ-2027-000123"));

        System.out.println("== 2. Outbox: RR-BLR-2027-000124 (valid) and RR-HYD-2027-000125 (unknown SKU)");
        orders.placeWithOutbox("RR-BLR-2027-000124", "RR-SKU-0042", 3);
        try {
            orders.placeWithOutbox("RR-HYD-2027-000125", "RR-SKU-9999", 1);
        } catch (Exception e) {
            System.out.println("  RR-HYD-2027-000125 failed: " + e.getClass().getSimpleName() + ", rolled back with its outbox row");
        }
        printOutbox();

        System.out.println("== 3. The relay publishes, gets the ack, then dies before its commit");
        try {
            relay.relayBatch(true);
        } catch (IllegalStateException e) {
            System.out.println("  relay: " + e.getMessage());
        }
        awaitSeen(2);
        printOutbox();

        System.out.println("== 4. The relay restarts and publishes the same row again");
        System.out.println("  relay published " + relay.relayBatch(false) + " row(s)");
        awaitSeen(3);
        printOutbox();

        System.out.println("== reservations in inventory-service");
        jdbc.sql("select order_id, count(*) from reservation group by order_id order by order_id")
                .query((rs, n) -> "  " + rs.getString(1) + ": " + rs.getInt(2) + " reservation(s), orders row: "
                        + count("orders", rs.getString(1)))
                .list().forEach(System.out::println);
    }

    private long count(String table, String orderId) {
        return jdbc.sql("select count(*) from " + table + " where order_id = ?").param(orderId).query(Long.class).single();
    }

    private void printOutbox() {
        var rows = jdbc.sql("select aggregate_id, published_at is not null from outbox order by id")
                .query((rs, n) -> "  outbox " + rs.getString(1) + (rs.getBoolean(2) ? " published" : " pending")).list();
        if (rows.isEmpty()) {
            System.out.println("  outbox is empty");
        }
        rows.forEach(System.out::println);
    }

    private static void awaitSeen(int n) throws InterruptedException {
        for (int i = 0; i < 300 && ReservationListener.seen.get() < n; i++) {
            Thread.sleep(100);
        }
    }
}
