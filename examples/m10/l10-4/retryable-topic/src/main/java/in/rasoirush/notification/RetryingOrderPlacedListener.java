package in.rasoirush.notification;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

import in.rasoirush.notification.SmsGateway.InvalidPhoneNumberException;
import org.springframework.kafka.annotation.BackOff;
import org.springframework.kafka.annotation.DltHandler;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.stereotype.Component;

@Component
class RetryingOrderPlacedListener {

    record Step(int stage, long offset, String line) {}

    private final SmsGateway sms;
    private final Map<String, Integer> attempts = new ConcurrentHashMap<>();
    final List<Step> steps = new CopyOnWriteArrayList<>();
    private volatile long firstDelivery;

    RetryingOrderPlacedListener(SmsGateway sms) {
        this.sms = sms;
    }

    // Failed records move to retry topics and come back after 1 s, 2 s and 4 s;
    // the main topic keeps flowing meanwhile. After the 4th attempt: order-events-dlt.
    @RetryableTopic(attempts = "4", backOff = @BackOff(delay = 1000, multiplier = 2.0),
            exclude = InvalidPhoneNumberException.class)
    @KafkaListener(id = "sms", topics = "order-events", groupId = "notification-service")
    void onOrderPlaced(OrderPlaced event, @Header(KafkaHeaders.RECEIVED_TOPIC) String topic,
            @Header(KafkaHeaders.OFFSET) long offset) {
        int attempt = attempts.merge(event.eventId(), 1, Integer::sum);
        try {
            sms.send(event, attempt);
            step(topic, offset, event, "attempt " + attempt + "  SMS sent");
        } catch (RuntimeException e) {
            step(topic, offset, event, "attempt " + attempt + "  " + e.getClass().getSimpleName());
            throw e;
        }
    }

    // Retry topics write kafka_exception-* and kafka_original-* headers (no "dlt-" in the names)
    @DltHandler
    void parked(OrderPlaced event, @Header(KafkaHeaders.RECEIVED_TOPIC) String topic,
            @Header(KafkaHeaders.OFFSET) long offset, @Header(KafkaHeaders.EXCEPTION_CAUSE_FQCN) byte[] cause) {
        String fqcn = new String(cause, StandardCharsets.UTF_8);
        step(topic, offset, event, "@DltHandler, cause " + fqcn.substring(fqcn.lastIndexOf('$') + 1));
    }

    private void step(String topic, long offset, OrderPlaced event, String outcome) {
        if (firstDelivery == 0) {
            firstDelivery = System.nanoTime();
        }
        int stage = topic.endsWith("-dlt") ? Integer.MAX_VALUE
                : topic.contains("-retry-") ? Integer.parseInt(topic.substring(topic.lastIndexOf('-') + 1)) : 0;
        steps.add(new Step(stage, offset, String.format("t=%.1f s  %-24s offset %d  %s  %s",
                (System.nanoTime() - firstDelivery) / 1e9, topic, offset, event.orderId(), outcome)));
    }
}
