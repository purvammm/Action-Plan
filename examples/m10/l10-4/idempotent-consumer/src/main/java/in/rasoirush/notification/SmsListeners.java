package in.rasoirush.notification;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.stereotype.Component;

// Two consumer groups on the same topic: the service before and after the fix
@Component
class SmsListeners {

    private final SmsService sms;
    private final CrashSwitch crash;
    final List<String> log = new CopyOnWriteArrayList<>();

    SmsListeners(SmsService sms, CrashSwitch crash) {
        this.sms = sms;
        this.crash = crash;
    }

    @KafkaListener(id = "naive", topics = "order-events", groupId = "naive-sms")
    void naive(OrderPlaced event, @Header(KafkaHeaders.OFFSET) long offset) {
        record("naive-sms", offset, event, sms.sendNaively(event));   // committed in PostgreSQL here
        crash.maybeCrash(event);                                       // ...but the offset is not committed yet
    }

    @KafkaListener(id = "idempotent", topics = "order-events", groupId = "idempotent-sms")
    void idempotent(OrderPlaced event, @Header(KafkaHeaders.OFFSET) long offset) {
        record("idempotent-sms", offset, event, sms.sendOnce(event));
        crash.maybeCrash(event);
    }

    private void record(String consumer, long offset, OrderPlaced event, String outcome) {
        log.add(String.format("%-15s offset %d  %s  event %s  %s", consumer, offset, event.orderId(),
                event.eventId().substring(0, 8), outcome));
    }
}
