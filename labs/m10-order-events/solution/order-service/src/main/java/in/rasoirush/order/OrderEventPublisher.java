package in.rasoirush.order;

import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.springframework.kafka.KafkaException;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.stereotype.Component;

@Component
class OrderEventPublisher {

    static final String TOPIC = "order-events";

    private final KafkaTemplate<String, OrderPlaced> kafka;

    OrderEventPublisher(KafkaTemplate<String, OrderPlaced> kafka) {
        this.kafka = kafka;
    }

    // Key = order ID: every event of one order lands in one partition, in order (lesson 10.3).
    // Waiting for the broker's acknowledgement means a 201 is only sent for an event Kafka has stored.
    SendResult<String, OrderPlaced> publish(OrderPlaced event) {
        try {
            return kafka.send(TOPIC, event.orderId(), event).get(10, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new OrderEventsUnavailableException("interrupted while publishing " + event.orderId(), e);
        } catch (ExecutionException | TimeoutException | KafkaException e) {
            // KafkaException: the send failed at once, for example while waiting max.block.ms for metadata
            throw new OrderEventsUnavailableException("Kafka did not acknowledge OrderPlaced for " + event.orderId(), e);
        }
    }
}
