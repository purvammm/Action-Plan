package in.rasoirush.notification;

import io.micrometer.core.instrument.MeterRegistry;
import java.util.UUID;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Component
class OrderEventsListener {

    private static final Logger log = LoggerFactory.getLogger(OrderEventsListener.class);

    private final JdbcClient jdbc;
    private final JsonMapper json;
    private final MeterRegistry meters;

    OrderEventsListener(JdbcClient jdbc, JsonMapper json, MeterRegistry meters) {
        this.jdbc = jdbc;
        this.json = json;
        this.meters = meters;
    }

    @KafkaListener(topics = "${rr.topics.order-events}")
    void on(ConsumerRecord<String, String> record) {
        JsonNode event = json.readTree(record.value());
        UUID eventId = UUID.fromString(event.get("eventId").asString());
        String type = event.get("eventType").asString();
        String orderId = event.get("orderId").asString();
        String customer = event.get("customerId").asString();
        String message = switch (type) {
            case "OrderPlaced" -> "We have your order " + orderId + ".";
            case "OrderConfirmed" -> "Order " + orderId + " is confirmed and on its way: about 20 minutes.";
            case "OrderCancelled" -> "Order " + orderId + " was cancelled: " + event.path("reason").asString("no reason given") + ".";
            default -> throw new IllegalArgumentException("unknown event type " + type);
        };
        int fresh = jdbc.sql("""
                insert into notification (event_id, order_id, event_type, customer_id, message)
                values (:event, :order, :type, :customer, :message) on conflict (event_id) do nothing""")
                .param("event", eventId).param("order", orderId).param("type", type)
                .param("customer", customer).param("message", message)
                .update();
        if (fresh == 1) {
            log.info("SMS to customer {}: {}", customer, message);   // a customer ID, never a phone number or OTP
        } else {
            log.info("duplicate {} for {} (event {}): already sent, skipped", type, orderId, eventId);
        }
        meters.counter("rasoi.notifications", "type", type, "outcome", fresh == 1 ? "sent" : "duplicate").increment();
    }
}
