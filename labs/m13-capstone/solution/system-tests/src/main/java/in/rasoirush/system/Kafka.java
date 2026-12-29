package in.rasoirush.system;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.apache.kafka.common.serialization.StringSerializer;

/** Reads order-events from the beginning, and re-delivers a record, for the duplicate checks. */
public final class Kafka {

    public record Event(String orderId, String eventId, String eventType, String value) {}

    private Kafka() {
    }

    /** Every record on order-events whose key is one of the orders. */
    public static List<Event> events(Collection<String> orderIds) {
        Map<String, Object> config = Map.of(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, Env.kafka(),
                ConsumerConfig.GROUP_ID_CONFIG, "system-tests-" + UUID.randomUUID(),
                ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest", ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, "false");
        List<Event> events = new ArrayList<>();
        try (var consumer = new KafkaConsumer<>(config, new StringDeserializer(), new StringDeserializer())) {
            consumer.subscribe(List.of("order-events"));
            Instant quietSince = Instant.now();
            boolean seenAny = false;
            while (Duration.between(quietSince, Instant.now()).toSeconds() < (seenAny ? 3 : 15)) {
                var records = consumer.poll(Duration.ofMillis(500));
                if (!records.isEmpty()) {
                    seenAny = true;
                    quietSince = Instant.now();
                }
                for (var record : records) {
                    if (orderIds.contains(record.key())) {
                        events.add(new Event(record.key(), header(record.headers().lastHeader("event-id")),
                                header(record.headers().lastHeader("event-type")), record.value()));
                    }
                }
            }
        }
        return events;
    }

    /** Publishes a record again, headers included: what a broker or relay redelivery looks like to a consumer. */
    public static void redeliver(String orderId, String eventId, String eventType, String value) {
        Map<String, Object> config = Map.of("bootstrap.servers", Env.kafka());
        try (var producer = new KafkaProducer<>(config, new StringSerializer(), new StringSerializer())) {
            var record = new ProducerRecord<>("order-events", orderId, value);
            record.headers().add("event-id", eventId.getBytes(StandardCharsets.UTF_8));
            record.headers().add("event-type", eventType.getBytes(StandardCharsets.UTF_8));
            producer.send(record).get();
        } catch (Exception e) {
            throw new IllegalStateException("could not publish to order-events", e);
        }
    }

    private static String header(org.apache.kafka.common.header.Header header) {
        return header == null ? null : new String(header.value(), StandardCharsets.UTF_8);
    }
}
