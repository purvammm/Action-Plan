package in.rasoirush.order;

import java.util.concurrent.CompletableFuture;

import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.stereotype.Component;

// order-service side: the order id is the key, so all events of one order share a partition
@Component
class OrderEventPublisher {

    private final KafkaTemplate<String, OrderPlaced> kafka;

    OrderEventPublisher(KafkaTemplate<String, OrderPlaced> kafka) {
        this.kafka = kafka;
    }

    CompletableFuture<SendResult<String, OrderPlaced>> publish(OrderPlaced event) {
        return kafka.send("order-events", event.orderId(), event);
    }
}
