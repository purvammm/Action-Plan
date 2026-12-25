package in.rasoirush.notification;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.stereotype.Component;

@Component
class OrderPlacedListener {

    private final SmsGateway sms;
    private final Map<Long, Integer> attempts = new ConcurrentHashMap<>();
    final List<String> timeline = new CopyOnWriteArrayList<>();
    private volatile long firstDelivery;

    OrderPlacedListener(SmsGateway sms) {
        this.sms = sms;
    }

    @KafkaListener(id = "sms", topics = "order-events", groupId = "notification-service")
    void onOrderPlaced(OrderPlaced event, @Header(KafkaHeaders.OFFSET) long offset) {
        int attempt = attempts.merge(offset, 1, Integer::sum);
        try {
            sms.send(event, attempt);
            log(offset, event, attempt, "SMS sent");
        } catch (RuntimeException e) {
            log(offset, event, attempt, e.getClass().getSimpleName());
            throw e;                                  // hand the record to the DefaultErrorHandler
        }
    }

    private void log(long offset, OrderPlaced event, int attempt, String outcome) {
        if (firstDelivery == 0) {
            firstDelivery = System.nanoTime();
        }
        timeline.add(String.format("t=%.1f s  offset %d  %s  attempt %d  %s",
                (System.nanoTime() - firstDelivery) / 1e9, offset, event.orderId(), attempt, outcome));
    }
}
