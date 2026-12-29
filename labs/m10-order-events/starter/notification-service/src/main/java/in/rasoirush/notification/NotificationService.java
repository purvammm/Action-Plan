package in.rasoirush.notification;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private static final String CONSUMER = "notification-service";   // STEP 6 uses it

    private final JdbcClient jdbc;
    private final SmsGateway sms;

    NotificationService(JdbcClient jdbc, SmsGateway sms) {
        this.jdbc = jdbc;
        this.sms = sms;
    }

    // One SMS per event, however often Kafka delivers it. The processed_event row and the sms_log row
    // commit together, or neither does.
    @Transactional
    public void notifyCustomer(OrderPlaced event) {
        // STEP 6: insert (consumer, event_id) into processed_event with "on conflict do nothing", in this
        // transaction. 0 rows inserted means Kafka delivered this event before: log
        // "duplicate event {} for {}, skipped" with the event ID and the order ID, and return.
        if (event.phone() == null || !event.phone().matches("\\+91\\d{10}")) {
            throw new InvalidPhoneNumberException(event.phone());     // bad data: no retry can fix it
        }
        String text = "Rasoi Rush: order " + event.orderId() + " for Rs " + event.total().toPlainString() + " is placed.";
        sms.send(event.phone(), text, event.eventId());               // may throw SmsGatewayUnavailableException
        jdbc.sql("insert into sms_log (order_id, event_id, phone, message) values (:orderId, :eventId, :phone, :message)")
                .param("orderId", event.orderId())
                .param("eventId", UUID.fromString(event.eventId()))
                .param("phone", event.phone())
                .param("message", text)
                .update();
    }
}
