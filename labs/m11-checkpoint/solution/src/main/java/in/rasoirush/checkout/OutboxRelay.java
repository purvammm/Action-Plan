package in.rasoirush.checkout;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** The polling relay: send a batch, wait for the acknowledgements, then mark the rows; a crash means a resend. */
@Component
class OutboxRelay {

    private final JdbcClient jdbc;
    private final KafkaTemplate<String, String> kafka;
    private final Faults faults;

    OutboxRelay(JdbcClient jdbc, KafkaTemplate<String, String> kafka, Faults faults) {
        this.jdbc = jdbc;
        this.kafka = kafka;
        this.faults = faults;
    }

    record Pending(long id, UUID eventId, String key, String type, String payload) {}

    @Scheduled(fixedDelay = 100)
    @Transactional
    public void relay() throws Exception {
        List<Pending> batch = jdbc.sql("""
                select id, event_id, aggregate_id, event_type, payload::text from outbox
                where published_at is null order by id limit 50 for update skip locked""")
                .query((rs, n) -> new Pending(rs.getLong(1), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4), rs.getString(5)))
                .list();
        if (batch.isEmpty()) {
            return;
        }
        List<CompletableFuture<?>> acks = new ArrayList<>();
        for (Pending p : batch) {
            var record = new ProducerRecord<>("order-events", p.key(), p.payload());
            record.headers().add("event-id", p.eventId().toString().getBytes(StandardCharsets.UTF_8));
            record.headers().add("event-type", p.type().getBytes(StandardCharsets.UTF_8));
            acks.add(kafka.send(record));
        }
        for (CompletableFuture<?> ack : acks) {
            ack.get(10, TimeUnit.SECONDS);
        }
        faults.afterRelayAcknowledged();
        jdbc.sql("update outbox set published_at = now() where id in (:ids)").param("ids", batch.stream().map(Pending::id).toList()).update();
    }
}
