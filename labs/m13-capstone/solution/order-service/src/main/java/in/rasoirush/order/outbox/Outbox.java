package in.rasoirush.order.outbox;

import in.rasoirush.order.Orders.Order;
import io.micrometer.tracing.Tracer;
import io.micrometer.tracing.propagation.Propagator;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

// Writes an event as a row in the caller's transaction: it is published if, and only if, the state change commits.
@Component
public class Outbox {

    public record OrderEvent(UUID eventId, String eventType, String orderId, String customerId, String storeCode, String sku,
            int quantity, String total, String status, String reason, Instant occurredAt) {}

    private final JdbcClient jdbc;
    private final JsonMapper json;
    private final Tracer tracer;
    private final Propagator propagator;

    Outbox(JdbcClient jdbc, JsonMapper json, Tracer tracer, Propagator propagator) {
        this.jdbc = jdbc;
        this.json = json;
        this.tracer = tracer;
        this.propagator = propagator;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void add(String eventType, Order order) {
        UUID eventId = UUID.randomUUID();
        var event = new OrderEvent(eventId, eventType, order.orderId(), order.customerId(), order.storeCode(), order.sku(),
                order.quantity(), order.total() == null ? null : order.total().toPlainString(), order.status(), order.reason(),
                Instant.now());
        jdbc.sql("""
                insert into outbox (event_id, aggregate_id, event_type, payload, traceparent)
                values (:id, :order, :type, :payload::jsonb, :traceparent)""")
                .param("id", eventId).param("order", order.orderId()).param("type", eventType)
                .param("payload", json.writeValueAsString(event)).param("traceparent", currentTraceparent())
                .update();
    }

    // The relay publishes later, on another thread, so the trace context travels in the row (lesson 11.7).
    private String currentTraceparent() {
        var span = tracer.currentSpan();
        if (span == null) {
            return null;
        }
        Map<String, String> headers = new HashMap<>();
        propagator.inject(span.context(), headers, Map::put);
        return headers.get("traceparent");
    }
}
