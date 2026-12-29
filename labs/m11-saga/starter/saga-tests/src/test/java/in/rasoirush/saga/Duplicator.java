package in.rasoirush.saga;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.errors.WakeupException;
import org.apache.kafka.common.serialization.ByteArrayDeserializer;
import org.apache.kafka.common.serialization.ByteArraySerializer;

/**
 * Duplicate deliveries on purpose: it reads the three saga topics from their current end and publishes an
 * exact copy (key, value, headers, so the same event ID and traceparent) of every n-th record of each topic.
 */
final class Duplicator implements AutoCloseable {

    private static final List<String> TOPICS = List.of("order-events", "inventory-events", "payment-events");

    private final KafkaConsumer<byte[], byte[]> consumer;
    private final KafkaProducer<byte[], byte[]> producer;
    private final Thread thread;
    private final int every;
    private final Map<String, AtomicInteger> seen = new ConcurrentHashMap<>();
    private final Map<String, AtomicInteger> copies = new ConcurrentHashMap<>();
    private volatile boolean running = true;

    Duplicator(String bootstrap, int every) {
        this.every = every;
        Properties c = new Properties();
        c.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap);
        c.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, ByteArrayDeserializer.class.getName());
        c.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, ByteArrayDeserializer.class.getName());
        c.put(ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, "false");
        consumer = new KafkaConsumer<>(c);
        List<TopicPartition> partitions = TOPICS.stream().flatMap(t -> consumer.partitionsFor(t, Duration.ofSeconds(30)).stream())
                .map(p -> new TopicPartition(p.topic(), p.partition())).toList();
        consumer.assign(partitions);
        consumer.seekToEnd(partitions);
        partitions.forEach(consumer::position);
        Properties p = new Properties();
        p.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap);
        p.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class.getName());
        p.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class.getName());
        producer = new KafkaProducer<>(p);
        thread = new Thread(this::run, "duplicator");
        thread.setDaemon(true);
        thread.start();
    }

    private void run() {
        try {
            while (running) {
                for (ConsumerRecord<byte[], byte[]> r : consumer.poll(Duration.ofMillis(200))) {
                    if (seen.computeIfAbsent(r.topic(), t -> new AtomicInteger()).incrementAndGet() % every == 0) {
                        producer.send(new ProducerRecord<>(r.topic(), null, r.key(), r.value(), r.headers()));
                        copies.computeIfAbsent(r.topic(), t -> new AtomicInteger()).incrementAndGet();
                    }
                }
            }
        } catch (WakeupException e) {
            // stopping
        } finally {
            producer.flush();
            consumer.close(Duration.ofSeconds(5));
        }
    }

    int copies() {
        return copies.values().stream().mapToInt(AtomicInteger::get).sum();
    }

    Map<String, Integer> byTopic() {
        Map<String, Integer> counts = new TreeMap<>();
        copies.forEach((topic, n) -> counts.put(topic, n.get()));
        return counts;
    }

    void stop() throws InterruptedException {
        running = false;
        consumer.wakeup();
        thread.join(10_000);
    }

    @Override
    public void close() throws InterruptedException {
        if (thread.isAlive()) {
            stop();
        }
        producer.close(Duration.ofSeconds(5));
    }
}
