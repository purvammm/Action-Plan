package in.rasoirush.notification;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.producer.Producer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.header.internals.RecordHeader;
import org.apache.kafka.common.serialization.ByteArrayDeserializer;
import org.apache.kafka.common.serialization.ByteArraySerializer;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.apache.kafka.common.serialization.StringSerializer;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.kafka.core.DefaultKafkaConsumerFactory;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.ProducerFactory;

/** Plays order-service (raw records with exact bytes and headers) and an operator reading the DLT. */
@TestComponent
class Topics {

    private final Producer<String, byte[]> producer;
    private final Map<String, Object> consumerConfig;

    Topics(ProducerFactory<Object, Object> producers) {
        Map<String, Object> config = new java.util.HashMap<>(producers.getConfigurationProperties());
        config.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        config.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class);
        this.producer = new DefaultKafkaProducerFactory<String, byte[]>(config).createProducer();
        this.consumerConfig = Map.of(
                ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, config.get(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG),
                ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class,
                ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, ByteArrayDeserializer.class,
                ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, false);
    }

    static String orderPlaced(String eventId, String orderId, String phone) {
        return """
                {"eventId":"%s","orderId":"%s","customer":"Rohan","phone":"%s","store":"BLR-HSR",\
                "sku":"RR-SKU-0042","quantity":1,"total":30.00,"placedAt":"2027-03-14T13:05:00Z"}"""
                .formatted(eventId, orderId, phone);
    }

    static String newEventId() {
        return UUID.randomUUID().toString();
    }

    /** Sends to partition 0 of order-events, so records of one test keep their order. */
    void send(String key, byte[] value, Map<String, String> headers) {
        var record = new ProducerRecord<>("order-events", 0, key, value);
        headers.forEach((name, v) -> record.headers().add(new RecordHeader(name, v.getBytes())));
        try {
            producer.send(record).get();
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    void send(String key, String json) {
        send(key, json.getBytes(), Map.of());
    }

    /** Starts reading order-events-dlt at its current end. */
    DltWatch watchDlt() {
        Consumer<String, byte[]> consumer = new DefaultKafkaConsumerFactory<String, byte[]>(consumerConfig).createConsumer("dlt-reader", "probe");
        List<TopicPartition> partitions = consumer.partitionsFor("order-events-dlt").stream()
                .map(p -> new TopicPartition(p.topic(), p.partition())).toList();
        consumer.assign(partitions);
        consumer.seekToEnd(partitions);
        partitions.forEach(consumer::position);
        return new DltWatch(consumer);
    }

    record DltWatch(Consumer<String, byte[]> consumer) implements AutoCloseable {

        Optional<ConsumerRecord<String, byte[]>> find(String key, Duration within) {
            long deadline = System.nanoTime() + within.toNanos();
            while (System.nanoTime() < deadline) {
                for (ConsumerRecord<String, byte[]> record : consumer.poll(Duration.ofMillis(200))) {
                    if (key.equals(record.key())) {
                        return Optional.of(record);
                    }
                }
            }
            return Optional.empty();
        }

        @Override
        public void close() {
            consumer.close();
        }
    }
}
