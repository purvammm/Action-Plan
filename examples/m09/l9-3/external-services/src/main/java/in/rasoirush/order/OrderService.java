package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// Three backing services: PostgreSQL for orders, Redis (Valkey) for cached views, Kafka for events.
@Service
public class OrderService {

    private final OrderRepository orders;
    private final KafkaTemplate<String, String> kafka;
    private final Clock clock;

    public OrderService(OrderRepository orders, KafkaTemplate<String, String> kafka, Clock clock) {
        this.orders = orders;
        this.kafka = kafka;
        this.clock = clock;
    }

    @Transactional
    public OrderView place(String orderNumber, String customer, BigDecimal total) {
        OrderView placed = orders.save(new Order(orderNumber, customer, total, Instant.now(clock))).toView();
        // Sending inside the database transaction is the dual-write problem; module 11 replaces it with an outbox.
        kafka.send("order-events", orderNumber, """
                {"type":"OrderPlaced","orderNumber":"%s","total":%s}""".formatted(orderNumber, total));
        return placed;
    }

    @Cacheable("orders")
    public Optional<OrderView> find(String orderNumber) {
        return orders.findById(orderNumber).map(Order::toView);
    }
}
