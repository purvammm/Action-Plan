package in.rasoirush.order;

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

    // STEP 4: send with the order ID as the key, then wait for the broker's acknowledgement
    // (get with a timeout) and turn ExecutionException, TimeoutException and KafkaException into
    // OrderEventsUnavailableException, so a 201 is only sent for an event Kafka has stored.
    SendResult<String, OrderPlaced> publish(OrderPlaced event) {
        kafka.send(TOPIC, event);
        return null;
    }
}
