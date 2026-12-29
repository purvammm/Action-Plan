package in.rasoirush.outbox;

import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes an event as a row of the outbox table, inside the caller's transaction (lesson 11.5): if the
 * business change rolls back, so does the event; if it commits, the relay will publish the event.
 */
@Component
public class Outbox {

    private final JdbcClient jdbc;
    private final TraceContexts traces;

    Outbox(JdbcClient jdbc, TraceContexts traces) {
        this.jdbc = jdbc;
        this.traces = traces;
    }

    /** Returns the event ID: minted once, here; consumers deduplicate on it. */
    @Transactional(propagation = Propagation.MANDATORY)
    public UUID add(String topic, String key, String eventType, String payloadJson) {
        UUID eventId = UUID.randomUUID();
        jdbc.sql("""
                insert into outbox (event_id, topic, aggregate_id, event_type, payload, traceparent)
                values (:eventId, :topic, :key, :type, :payload::jsonb, :traceparent)""")
                .param("eventId", eventId).param("topic", topic).param("key", key).param("type", eventType)
                .param("payload", payloadJson).param("traceparent", traces.current())
                .update();
        return eventId;
    }
}
