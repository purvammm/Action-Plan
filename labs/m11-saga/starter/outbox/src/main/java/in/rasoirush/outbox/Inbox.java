package in.rasoirush.outbox;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.header.Header;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Inbox deduplication: one row per (consumer, event ID), in the same transaction as the consumer's work. */
@Component
public class Inbox {

    private final JdbcClient jdbc;

    Inbox(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** True the first time this consumer sees the event; false for every redelivery or copy. */
    @Transactional(propagation = Propagation.MANDATORY)
    public boolean firstTime(String consumer, UUID eventId) {
        return jdbc.sql("insert into inbox (consumer, event_id) values (:consumer, :eventId) on conflict do nothing")
                .param("consumer", consumer).param("eventId", eventId)
                .update() == 1;
    }

    public static UUID eventId(ConsumerRecord<?, ?> record) {
        return UUID.fromString(header(record, OutboxRelay.EVENT_ID));
    }

    public static String eventType(ConsumerRecord<?, ?> record) {
        return header(record, OutboxRelay.EVENT_TYPE);
    }

    private static String header(ConsumerRecord<?, ?> record, String name) {
        Header header = record.headers().lastHeader(name);
        if (header == null) {
            throw new IllegalArgumentException("record at offset " + record.offset() + " has no " + name + " header");
        }
        return new String(header.value(), StandardCharsets.UTF_8);
    }
}
