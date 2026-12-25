package in.rasoirush.order;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// A polling relay. Production runs it on a schedule (every 200 ms here at Rasoi Rush) or replaces it with CDC.
@Component
public class OutboxRelay {

    private final JdbcClient jdbc;
    private final KafkaTemplate<String, String> kafka;

    OutboxRelay(JdbcClient jdbc, KafkaTemplate<String, String> kafka) {
        this.jdbc = jdbc;
        this.kafka = kafka;
    }

    record Pending(long id, UUID eventId, String aggregateId, String payload) {
    }

    @Transactional
    public int relayBatch(boolean crashAfterSend) throws Exception {
        var batch = jdbc.sql("""
                select id, event_id, aggregate_id, payload::text from outbox
                where published_at is null
                order by id
                limit 100
                for update skip locked""")                  // a second relay instance skips these rows
                .query((rs, n) -> new Pending(rs.getLong(1), rs.getObject(2, UUID.class), rs.getString(3), rs.getString(4)))
                .list();
        for (Pending p : batch) {
            var record = new ProducerRecord<>("order-events", p.aggregateId(), p.payload());  // key = order ID
            record.headers().add("event-id", p.eventId().toString().getBytes(StandardCharsets.UTF_8));
            kafka.send(record).get(10, TimeUnit.SECONDS);                                    // wait for the ack
            if (crashAfterSend) {
                throw new IllegalStateException("relay killed after the Kafka ack, before its commit");
            }
            jdbc.sql("update outbox set published_at = now() where id = ?").param(p.id()).update();
        }
        return batch.size();
    }
}
