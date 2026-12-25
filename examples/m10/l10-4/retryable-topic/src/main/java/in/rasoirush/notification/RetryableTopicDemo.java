package in.rasoirush.notification;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.UUID;
import java.util.function.BooleanSupplier;

import in.rasoirush.notification.RetryingOrderPlacedListener.Step;
import org.apache.kafka.clients.admin.Admin;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.kafka.core.KafkaAdmin;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component
class RetryableTopicDemo implements ApplicationRunner {

    private final KafkaTemplate<Object, Object> kafka;
    private final RetryingOrderPlacedListener listener;
    private final KafkaAdmin admin;

    RetryableTopicDemo(KafkaTemplate<Object, Object> kafka, RetryingOrderPlacedListener listener, KafkaAdmin admin) {
        this.kafka = kafka;
        this.listener = listener;
        this.admin = admin;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        send("RR-PNQ-2027-000123", "Ananya", "+919000000123", "60.00");
        send("RR-BLR-2027-000124", "Rohan", "+919000000124", "90.00");
        send("RR-PNQ-2027-000126", "Ananya", "+919000000123", "45.00");
        send("RR-HYD-2027-000131", "Meera", "98765", "30.00");
        send("RR-BLR-2027-000127", "Rohan", "+919000000124", "120.00");

        await(() -> listener.steps.stream().filter(s -> s.stage() == Integer.MAX_VALUE).count() == 2
                && listener.steps.stream().anyMatch(s -> s.line().contains("000124  attempt 3")));
        try (Admin client = Admin.create(admin.getConfigurationProperties())) {
            System.out.println("topics: " + client.listTopics().names().get().stream()
                    .filter(name -> name.startsWith("order-events")).sorted().toList());
        }
        listener.steps.stream().sorted(Comparator.comparingInt(Step::stage).thenComparingLong(Step::offset))
                .forEach(step -> System.out.println(step.line()));
    }

    private void send(String orderId, String customer, String phone, String total) throws Exception {
        kafka.send("order-events", orderId, new OrderPlaced(UUID.nameUUIDFromBytes(orderId.getBytes()).toString(),
                orderId, customer, phone, new BigDecimal(total))).get();
    }

    private static void await(BooleanSupplier condition) throws InterruptedException {
        long deadline = System.nanoTime() + 60_000_000_000L;
        while (!condition.getAsBoolean()) {
            if (System.nanoTime() > deadline) {
                throw new IllegalStateException("timed out waiting");
            }
            Thread.sleep(50);
        }
    }
}
