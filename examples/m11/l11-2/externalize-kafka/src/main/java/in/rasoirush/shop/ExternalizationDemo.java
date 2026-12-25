package in.rasoirush.shop;

import in.rasoirush.delivery.DeliveryListener;
import in.rasoirush.shop.order.OrderPlaced;
import in.rasoirush.shop.order.OrderPlaced.Line;
import in.rasoirush.shop.order.OrderService;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class ExternalizationDemo implements ApplicationRunner {

    private final OrderService orders;
    private final JdbcClient jdbc;
    private final DeliveryListener delivery;

    ExternalizationDemo(OrderService orders, JdbcClient jdbc, DeliveryListener delivery) {
        this.orders = orders;
        this.jdbc = jdbc;
        this.delivery = delivery;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        System.out.println("== delivery-service's JsonMapper: FAIL_ON_UNKNOWN_PROPERTIES = " + delivery.failsOnUnknownProperties());
        System.out.println("== place two orders");
        orders.place(new OrderPlaced(2, "RR-PNQ-2027-000123", "PNQ-BANER", "Ananya",
                List.of(new Line("RR-SKU-0042", 2, new BigDecimal("30.00"))), new BigDecimal("60.00"), "19:00-19:20"));
        awaitDeliveries(1);
        orders.place(new OrderPlaced(2, "RR-BLR-2027-000124", "BLR-HSR", "Rohan",
                List.of(new Line("RR-SKU-0042", 3, new BigDecimal("30.00"))), new BigDecimal("90.00"), "19:10-19:30"));
        awaitDeliveries(2);
        Thread.sleep(300);
        System.out.println("== event_publication");
        jdbc.sql("select listener_id, status, completion_attempts from event_publication order by publication_date")
                .query((rs, n) -> "  " + rs.getString(1) + "  " + rs.getString(2) + "  attempts=" + rs.getInt(3))
                .list().forEach(System.out::println);
    }

    private static void awaitDeliveries(int n) throws InterruptedException {
        for (int i = 0; i < 300 && DeliveryListener.RECEIVED.get() < n; i++) {
            Thread.sleep(100);
        }
    }
}
