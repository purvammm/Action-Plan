package in.rasoirush.shop.order;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;

    OrderService(JdbcClient jdbc, ApplicationEventPublisher events) {
        this.jdbc = jdbc;
        this.events = events;
    }

    @Transactional
    public void place(OrderPlaced order, boolean failAfterPublish) {
        jdbc.sql("insert into orders (order_id, customer, total) values (?, ?, ?)")
                .params(order.orderId(), order.customer(), order.total()).update();
        // The registry writes one event_publication row per listener, in THIS transaction
        events.publishEvent(order);
        if (failAfterPublish) {
            throw new IllegalStateException("price check failed after publishing");
        }
    }
}
