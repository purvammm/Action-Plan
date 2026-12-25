package in.rasoirush.order;

import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private final JdbcClient jdbc;
    private final KafkaTemplate<String, String> kafka;

    OrderService(JdbcClient jdbc, KafkaTemplate<String, String> kafka) {
        this.jdbc = jdbc;
        this.kafka = kafka;
    }

    // The dual write: two systems, no shared transaction
    @Transactional
    public void placeWithDualWrite(String orderId, String sku, int quantity) throws Exception {
        jdbc.sql("insert into orders (order_id) values (?)").param(orderId).update();
        kafka.send("order-events", orderId, event(UUID.randomUUID(), orderId, sku, quantity)).get(10, TimeUnit.SECONDS);
        jdbc.sql("insert into order_line (order_id, sku, quantity) values (?, ?, ?)")
                .params(orderId, sku, quantity).update();         // fails for an unknown SKU: rollback
    }

    // The outbox: the event is a row in the same transaction as the order
    @Transactional
    public void placeWithOutbox(String orderId, String sku, int quantity) {
        jdbc.sql("insert into orders (order_id) values (?)").param(orderId).update();
        jdbc.sql("insert into order_line (order_id, sku, quantity) values (?, ?, ?)")
                .params(orderId, sku, quantity).update();
        UUID eventId = UUID.randomUUID();
        jdbc.sql("""
                insert into outbox (event_id, aggregate_id, event_type, payload)
                values (?, ?, 'OrderPlaced', ?::jsonb)""")
                .params(eventId, orderId, event(eventId, orderId, sku, quantity)).update();
    }

    static String event(UUID eventId, String orderId, String sku, int quantity) {
        return "{\"eventId\":\"" + eventId + "\",\"orderId\":\"" + orderId + "\",\"sku\":\"" + sku
                + "\",\"quantity\":" + quantity + "}";
    }
}
