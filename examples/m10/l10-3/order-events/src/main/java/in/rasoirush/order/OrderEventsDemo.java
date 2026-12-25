package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.function.BooleanSupplier;

import in.rasoirush.order.OrderEventListeners.Received;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.kafka.config.KafkaListenerEndpointRegistry;
import org.springframework.kafka.listener.MessageListenerContainer;
import org.springframework.stereotype.Component;

@Component
class OrderEventsDemo implements ApplicationRunner {

    private final OrderEventPublisher publisher;
    private final OrderEventListeners listeners;
    private final KafkaListenerEndpointRegistry registry;

    OrderEventsDemo(OrderEventPublisher publisher, OrderEventListeners listeners, KafkaListenerEndpointRegistry registry) {
        this.publisher = publisher;
        this.listeners = listeners;
        this.registry = registry;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        var producer = ProducerConfig.configDef().defaultValues();
        var consumer = ConsumerConfig.configDef().defaultValues();
        System.out.printf("Kafka 4.4 client defaults: acks=%s enable.idempotence=%s linger.ms=%s auto.offset.reset=%s%n",
                producer.get("acks"), producer.get("enable.idempotence"), producer.get("linger.ms"),
                consumer.get("auto.offset.reset"));

        // Wait until the group has settled: three notification consumers with one partition each
        MessageListenerContainer notification = registry.getListenerContainer("notification");
        await(() -> notification.getAssignmentsByClientId() != null
                && notification.getAssignmentsByClientId().size() == 3
                && notification.getAssignmentsByClientId().values().stream().allMatch(p -> p.size() == 1));
        await(() -> registry.getListenerContainer("analytics").getAssignedPartitions().size() == 3);

        send(event("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER", "60.00"));
        send(event("RR-BLR-2027-000124", "Rohan", "BLR-HSR", "90.00"));
        send(event("RR-HYD-2027-000131", "Meera", "HYD-GACHI", "30.00"));
        send(event("RR-PNQ-2027-000126", "Ananya", "PNQ-BANER", "120.00"));
        await(() -> count("notification-service") == 4 && count("analytics-service") == 4);
        report("notification-service");
        report("analytics-service");

        MessageListenerContainer loyalty = registry.getListenerContainer("loyalty");
        loyalty.start();
        await(() -> loyalty.getAssignedPartitions() != null && loyalty.getAssignedPartitions().size() == 3);
        Thread.sleep(1500);                     // let the new group reset its position to the log end
        System.out.println("loyalty-service joins now, with auto.offset.reset=latest: "
                + count("loyalty-service") + " of the 4 earlier events");
        send(event("RR-BLR-2027-000127", "Rohan", "BLR-HSR", "45.00"));
        await(() -> count("loyalty-service") == 1 && count("notification-service") == 5);
        report("loyalty-service");
    }

    private void send(OrderPlaced event) throws Exception {
        var result = publisher.publish(event).get();          // wait for the broker's ack (acks=all)
        System.out.printf("sent %s -> partition %d, offset %d%n", event.orderId(),
                result.getRecordMetadata().partition(), result.getRecordMetadata().offset());
    }

    private void report(String group) {
        List<Received> got = listeners.received.stream().filter(r -> r.group().equals(group))
                .sorted(Comparator.comparing(Received::partition).thenComparing(Received::offset)).toList();
        long threads = got.stream().map(Received::thread).distinct().count();
        boolean onePartitionPerThread = got.stream()
                .collect(java.util.stream.Collectors.groupingBy(Received::thread,
                        java.util.stream.Collectors.mapping(Received::partition, java.util.stream.Collectors.toSet())))
                .values().stream().allMatch(partitions -> partitions.size() == 1);
        System.out.printf("%s received %d event%s on %d consumer thread%s%s%n", group, got.size(),
                got.size() == 1 ? "" : "s", threads, threads == 1 ? "" : "s",
                threads > 1 && onePartitionPerThread ? ", each thread owning one partition" : "");
        for (Received r : got) {
            System.out.printf("  partition %d offset %d  %s  %s %s %s%n", r.partition(), r.offset(),
                    r.event().orderId(), r.event().customer(), r.event().store(), r.event().total());
        }
    }

    private long count(String group) {
        return listeners.received.stream().filter(r -> r.group().equals(group)).count();
    }

    private static void await(BooleanSupplier condition) throws InterruptedException {
        long deadline = System.nanoTime() + 30_000_000_000L;
        while (!condition.getAsBoolean()) {
            if (System.nanoTime() > deadline) {
                throw new IllegalStateException("timed out waiting");
            }
            Thread.sleep(50);
        }
    }

    private static OrderPlaced event(String orderId, String customer, String store, String total) {
        return new OrderPlaced(UUID.nameUUIDFromBytes(orderId.getBytes()).toString(), orderId, customer, store,
                new BigDecimal(total), Instant.parse("2027-03-14T13:05:00Z"));
    }
}
