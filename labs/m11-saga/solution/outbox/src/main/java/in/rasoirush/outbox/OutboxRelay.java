package in.rasoirush.outbox;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import io.micrometer.tracing.Span;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * A polling relay (lesson 11.5). In one transaction: lock a batch of unpublished rows, send each with its
 * key, wait for Kafka's acknowledgements, then mark the rows published. A crash anywhere in between means
 * a resend, never a loss; consumers absorb the resend with their inbox.
 */
@Component
public class OutboxRelay {

    public static final String EVENT_ID = "event-id";
    public static final String EVENT_TYPE = "event-type";

    private final JdbcClient jdbc;
    private final KafkaTemplate<String, String> kafka;
    private final TraceContexts traces;
    private final RelayChaos chaos;

    OutboxRelay(JdbcClient jdbc, KafkaTemplate<String, String> kafka, TraceContexts traces, RelayChaos chaos) {
        this.jdbc = jdbc;
        this.kafka = kafka;
        this.traces = traces;
        this.chaos = chaos;
    }

    record Pending(long id, UUID eventId, String topic, String key, String type, String payload, String traceparent) {}

    @Scheduled(fixedDelayString = "${rr.outbox.poll-interval:200ms}")
    @Transactional
    public void relay() throws Exception {
        List<Pending> batch = jdbc.sql("""
                select id, event_id, topic, aggregate_id, event_type, payload::text, traceparent from outbox
                where published_at is null
                order by id
                limit 100
                for update skip locked""")
                .query((rs, n) -> new Pending(rs.getLong(1), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4),
                        rs.getString(5), rs.getString(6), rs.getString(7)))
                .list();
        if (batch.isEmpty()) {
            return;
        }
        List<CompletableFuture<?>> acks = new ArrayList<>();
        for (Pending p : batch) {
            var record = new ProducerRecord<>(p.topic(), p.key(), p.payload());                // key = aggregate ID
            record.headers().add(EVENT_ID, p.eventId().toString().getBytes(StandardCharsets.UTF_8));
            record.headers().add(EVENT_TYPE, p.type().getBytes(StandardCharsets.UTF_8));
            // Continue the trace of the request that wrote the row; KafkaTemplate's observation then
            // writes that trace's traceparent into the record headers.
            Span span = traces.continueTrace(p.traceparent(), "outbox relay " + p.type());
            try (var scope = traces.inScope(span)) {
                acks.add(kafka.send(record));
            } finally {
                span.end();
            }
        }
        for (CompletableFuture<?> ack : acks) {
            ack.get(10, TimeUnit.SECONDS);                                                     // wait for the broker
        }
        chaos.afterAcknowledged(batch.size());
        jdbc.sql("update outbox set published_at = now() where id in (:ids)")
                .param("ids", batch.stream().map(Pending::id).toList())
                .update();
    }
}
