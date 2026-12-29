package in.rasoirush.order;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.TopicPartition;
import org.springframework.boot.test.context.TestComponent;
import org.springframework.kafka.core.ConsumerFactory;

/** Reads order-events from "now" on, the way a new consumer would, to see what order-service published. */
@TestComponent
class OrderEventsProbe {

    private final ConsumerFactory<String, String> consumers;

    OrderEventsProbe(ConsumerFactory<String, String> consumers) {
        this.consumers = consumers;
    }

    /** Starts at the current end of every partition; call it before placing the order. */
    Watch watch() {
        Consumer<String, String> consumer = consumers.createConsumer("order-service-tests", "probe");
        List<TopicPartition> partitions = consumer.partitionsFor("order-events").stream()
                .map(p -> new TopicPartition(p.topic(), p.partition())).toList();
        consumer.assign(partitions);
        consumer.seekToEnd(partitions);
        partitions.forEach(consumer::position);           // resolve the end offsets now, not at the first poll
        return new Watch(consumer);
    }

    static final class Watch implements AutoCloseable {

        private final Consumer<String, String> consumer;

        private Watch(Consumer<String, String> consumer) {
            this.consumer = consumer;
        }

        /** The first record whose JSON mentions the order, keyed or not. */
        Optional<ConsumerRecord<String, String>> find(String orderId, Duration within) {
            long deadline = System.nanoTime() + within.toNanos();
            while (System.nanoTime() < deadline) {
                for (ConsumerRecord<String, String> record : consumer.poll(Duration.ofMillis(200))) {
                    if (record.value() != null && record.value().contains("\"" + orderId + "\"")) {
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
