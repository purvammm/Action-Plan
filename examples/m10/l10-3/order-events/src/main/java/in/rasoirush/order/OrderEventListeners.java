package in.rasoirush.order;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.stereotype.Component;

// Three consumer groups. In production each lives in its own service.
@Component
class OrderEventListeners {

    record Received(String group, String thread, int partition, long offset, OrderPlaced event) {}

    final List<Received> received = new CopyOnWriteArrayList<>();

    @KafkaListener(id = "notification", topics = "order-events", groupId = "notification-service", concurrency = "3")
    void notification(OrderPlaced event, @Header(KafkaHeaders.RECEIVED_PARTITION) int partition,
            @Header(KafkaHeaders.OFFSET) long offset) {
        record("notification-service", partition, offset, event);
    }

    @KafkaListener(id = "analytics", topics = "order-events", groupId = "analytics-service")
    void analytics(OrderPlaced event, @Header(KafkaHeaders.RECEIVED_PARTITION) int partition,
            @Header(KafkaHeaders.OFFSET) long offset) {
        record("analytics-service", partition, offset, event);
    }

    // Started later, and reads from the end of the log like any new group with "latest"
    @KafkaListener(id = "loyalty", topics = "order-events", groupId = "loyalty-service", autoStartup = "false",
            properties = "auto.offset.reset=latest")
    void loyalty(OrderPlaced event, @Header(KafkaHeaders.RECEIVED_PARTITION) int partition,
            @Header(KafkaHeaders.OFFSET) long offset) {
        record("loyalty-service", partition, offset, event);
    }

    private void record(String group, int partition, long offset, OrderPlaced event) {
        received.add(new Received(group, Thread.currentThread().getName(), partition, offset, event));
    }
}
