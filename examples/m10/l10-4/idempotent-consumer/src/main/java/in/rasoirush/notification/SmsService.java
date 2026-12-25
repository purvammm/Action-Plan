package in.rasoirush.notification;

import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class SmsService {

    private final JdbcClient jdbc;

    SmsService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // Before the fix: every delivery sends an SMS
    @Transactional
    public String sendNaively(OrderPlaced event) {
        queueSms("naive-sms", event);
        return "SMS queued";
    }

    // After the fix: record the event id in the same transaction as the side effect
    @Transactional
    public String sendOnce(OrderPlaced event) {
        int fresh = jdbc.sql("""
                insert into processed_event (consumer, event_id) values ('idempotent-sms', :eventId)
                on conflict do nothing""")
                .param("eventId", UUID.fromString(event.eventId()))
                .update();
        if (fresh == 0) {
            return "already processed, skipped";
        }
        queueSms("idempotent-sms", event);
        return "SMS queued";
    }

    private void queueSms(String consumer, OrderPlaced event) {
        jdbc.sql("insert into sms_log (consumer, order_id, event_id) values (:consumer, :orderId, :eventId)")
                .param("consumer", consumer).param("orderId", event.orderId())
                .param("eventId", UUID.fromString(event.eventId()))
                .update();
    }
}
