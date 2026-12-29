package in.rasoirush.order.outbox;

import in.rasoirush.order.ChaosSwitch;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

// A polling relay: every 200 ms it publishes up to 100 unpublished rows, keyed by order ID, and waits
// for Kafka's acknowledgement before marking them published. A crash in between publishes them again,
// which is why every consumer deduplicates on event-id.
@Component
class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

    private record Pending(long id, UUID eventId, String orderId, String type, String payload, String traceparent) {}

    private final JdbcClient jdbc;
    private final KafkaTemplate<String, String> kafka;
    private final TransactionTemplate transactions;
    private final ChaosSwitch chaos;
    private final String topic;

    OutboxRelay(JdbcClient jdbc, KafkaTemplate<String, String> kafka, TransactionTemplate transactions, ChaosSwitch chaos,
            @Value("${rr.topics.order-events}") String topic) {
        this.jdbc = jdbc;
        this.kafka = kafka;
        this.transactions = transactions;
        this.chaos = chaos;
        this.topic = topic;
    }

    @Scheduled(fixedDelayString = "${rr.outbox.poll-millis:200}")
    void relay() {
        transactions.executeWithoutResult(status -> {
            List<Pending> batch = jdbc.sql("""
                    select id, event_id, aggregate_id, event_type, payload::text, traceparent from outbox
                    where published_at is null order by id limit 100
                    for update skip locked""")                    // a second relay instance takes other rows
                    .query((rs, n) -> new Pending(rs.getLong(1), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4),
                            rs.getString(5), rs.getString(6)))
                    .list();
            if (batch.isEmpty()) {
                return;
            }
            List<CompletableFuture<SendResult<String, String>>> acks = new ArrayList<>();
            for (Pending p : batch) {
                var record = new ProducerRecord<>(topic, p.orderId(), p.payload());
                record.headers().add("event-id", p.eventId().toString().getBytes(StandardCharsets.UTF_8));
                record.headers().add("event-type", p.type().getBytes(StandardCharsets.UTF_8));
                if (p.traceparent() != null) {
                    record.headers().add("traceparent", p.traceparent().getBytes(StandardCharsets.UTF_8));
                }
                acks.add(kafka.send(record));
            }
            try {
                CompletableFuture.allOf(acks.toArray(CompletableFuture[]::new)).get(10, TimeUnit.SECONDS);
            } catch (Exception e) {
                throw new IllegalStateException("Kafka did not acknowledge the batch; it stays in the outbox", e);
            }
            if (chaos.relayCrashDue()) {
                log.warn("chaos: relay crash after Kafka acknowledged {} events, before marking them published", batch.size());
                Runtime.getRuntime().halt(137);                    // as abrupt as kill -9
            }
            jdbc.sql("update outbox set published_at = now() where id in (:ids)")
                    .param("ids", batch.stream().map(Pending::id).toList()).update();
            log.debug("relayed {} events", batch.size());
        });
    }
}
