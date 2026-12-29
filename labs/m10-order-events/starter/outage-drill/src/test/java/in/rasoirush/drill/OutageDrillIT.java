package in.rasoirush.drill;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.BooleanSupplier;
import java.util.stream.Collectors;

import com.github.tomakehurst.wiremock.WireMockServer;
import in.rasoirush.drill.OrderTraffic.Placed;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.header.internals.RecordHeader;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Test;

/**
 * The outage drill. order-service and notification-service run as two processes from their jars, with
 * WireMock standing in for inventory-service, and checkout traffic never stops. notification-service halts
 * right after committing the SMS for the 20th order (before Kafka hears about it) and stays down for
 * rr.drill.outage-seconds (120 by default). Meanwhile the drill resends five events that are already on
 * order-events and publishes one poison message. Then notification-service starts again and must catch up:
 * every order one SMS, the duplicates absorbed, the poison message on order-events-dlt.
 */
class OutageDrillIT {

    private static final Duration OUTAGE = Duration.ofSeconds(Long.getLong("rr.drill.outage-seconds", 120));
    private static final int CRASH_AFTER = 20;
    private static final Path DIR = Path.of("target", "drill");
    private static final Path REPORT = Path.of("target", "lab-report", "outage-drill.csv");

    @Test
    void aConsumerOutageLosesNothingAndThePoisonMessageReachesTheDlt() throws Exception {
        int base = 100_000 + (int) (System.currentTimeMillis() / 1000 % 800) * 1000;
        Path orderJar = Path.of(System.getProperty("rr.drill.order-service-jar", "../order-service/target/order-service-0.1.0-SNAPSHOT.jar"));
        Path notificationJar = Path.of(System.getProperty("rr.drill.notification-service-jar",
                "../notification-service/target/notification-service-0.1.0-SNAPSHOT.jar"));
        Map<String, Object> report = new LinkedHashMap<>();
        report.put("outage_seconds", OUTAGE.toSeconds());
        Files.deleteIfExists(REPORT);

        // Like Tomcat in inventory-service, the stand-in ignores the JDK client's h2c upgrade and answers HTTP/1.1
        WireMockServer inventory = new WireMockServer(options().dynamicPort().http2PlainDisabled(true));
        inventory.start();
        inventory.stubFor(post("/reservations").willReturn(aResponse().withStatus(201)
                .withHeader("Content-Type", "application/json")
                .withBody("{\"reservationId\":\"RES-DRILL\",\"orderId\":\"drill\",\"quantity\":1}")));

        try (DrillServices services = DrillServices.start(); Drill drill = new Drill(services)) {
            log("Kafka %s, PostgreSQL %s, inventory stand-in on port %d, outage %d s", services.kafka(), services.jdbcUrl(),
                    inventory.port(), OUTAGE.toSeconds());
            drill.ensureTopics();
            int orderPort = Drill.freePort();
            List<String> notificationArgs = List.of("--spring.kafka.bootstrap-servers=" + services.kafka(),
                    "--spring.datasource.url=" + services.jdbcUrl(), "--spring.datasource.username=" + services.user(),
                    "--spring.datasource.password=" + services.password(), "--spring.main.banner-mode=off",
                    "--logging.level.root=WARN", "--logging.level.in.rasoirush=INFO");

            try (TopicObserver orderEvents = new TopicObserver(services.kafka(), "order-events");
                 TopicObserver deadLetters = new TopicObserver(services.kafka(), "order-events-dlt");
                 ServiceProcess orderService = ServiceProcess.start("order-service", orderJar, DIR, List.of(
                         "--server.port=" + orderPort, "--spring.kafka.bootstrap-servers=" + services.kafka(),
                         "--spring.http.serviceclient.inventory.base-url=http://localhost:" + inventory.port(),
                         "--spring.main.banner-mode=off", "--logging.level.root=WARN"));
                 OrderTraffic traffic = new OrderTraffic(orderPort, base);
                 ServiceProcess first = ServiceProcess.start("notification-service-1", notificationJar, DIR,
                         plus(notificationArgs, "--rr.drill.crash-after-order=" + traffic.orderId(CRASH_AFTER)))) {

                String crashOrder = traffic.orderId(CRASH_AFTER);
                await("order-service health", Duration.ofSeconds(120), () -> Drill.healthy(orderPort));
                await("the sms_log table", Duration.ofSeconds(120), drill::smsTableExists);
                drill.deleteRunRows(base);

                // 1. Traffic starts; notification-service halts after committing the SMS for order 20.
                traffic.warmUp();
                traffic.start(Duration.ofMillis(250));
                int exitCode = first.awaitExit(Duration.ofSeconds(90));
                long crashedAt = System.nanoTime();
                report.put("crash_order", crashOrder);
                report.put("crash_exit_code", exitCode);
                report.put("crash_order_sms_before_restart", drill.smsCounts(List.of(crashOrder)).getOrDefault(crashOrder, 0));
                log("notification-service halted after %s with exit code %d; it stays down %d s", crashOrder, exitCode, OUTAGE.toSeconds());

                // 2. During the outage: five events resent as exact copies, then a poison message.
                sleepUntil(crashedAt + Duration.ofSeconds(Math.min(5, OUTAGE.toSeconds() / 3)).toNanos());
                List<String> resent = resend(drill, orderEvents, traffic);
                report.put("resent", resent.size());
                sleepUntil(crashedAt + Duration.ofSeconds(Math.min(10, OUTAGE.toSeconds() / 2)).toNanos());
                String poisonKey = "RR-PNQ-2027-" + String.format("%06d", base + 999);
                byte[] poison = ("{\"eventId\":\"6f1c2a9e-7d42-4b8e-9a51-000000000999\",\"orderId\":\"" + poisonKey
                        + "\",\"customer\":\"Ana").getBytes(StandardCharsets.UTF_8);   // truncated JSON
                var record = new ProducerRecord<>("order-events", poisonKey, poison);
                record.headers().add(new RecordHeader("event-type", "OrderPlaced".getBytes(StandardCharsets.UTF_8)));
                record.headers().add(new RecordHeader("producer", "order-service 0.1.1-SNAPSHOT (faulty build)".getBytes(StandardCharsets.UTF_8)));
                drill.send(record);
                log("resent %d events already on order-events, published a poison message with key %s", resent.size(), poisonKey);

                // 3. The consumer comes back after the outage; traffic continues for a few seconds more.
                sleepUntil(crashedAt + OUTAGE.toNanos());
                long restartedAt = System.nanoTime();
                List<Placed> beforeRestart = List.copyOf(traffic.placed);
                try (ServiceProcess second = ServiceProcess.start("notification-service-2", notificationJar, DIR, notificationArgs)) {
                    List<String> backlog = beforeRestart.stream().filter(p -> p.status() == 201).map(Placed::orderId).toList();
                    await("the backlog", Duration.ofSeconds(150), () -> drill.missing(backlog) == 0);
                    double catchUp = (System.nanoTime() - restartedAt) / 1e9;
                    sleepUntil(restartedAt + Duration.ofSeconds(10).toNanos());
                    traffic.close();

                    List<String> placed = traffic.placed.stream().filter(p -> p.status() == 201).map(Placed::orderId).toList();
                    await("every order and consumer lag 0", Duration.ofSeconds(90), () -> drill.missing(placed) == 0 && drill.lag() == 0);
                    await("the poison message on order-events-dlt", Duration.ofSeconds(8), () -> find(deadLetters, poisonKey) != null);
                    Thread.sleep(2000);                             // let any late duplicate land before counting

                    // 4. The evidence.
                    Map<String, Integer> sms = drill.smsCounts(placed);
                    long lost = placed.stream().filter(id -> sms.getOrDefault(id, 0) == 0).count();
                    long doubled = placed.stream().filter(id -> sms.getOrDefault(id, 0) > 1).count();
                    List<Placed> duringOutage = beforeRestart.stream().filter(p -> p.atNanos() >= crashedAt).toList();
                    List<String> duplicates = duplicateLines(List.of(first, second), Set.copyOf(placed));
                    ConsumerRecord<String, byte[]> dead = find(deadLetters, poisonKey);
                    long lag = drill.lag();

                    report.put("orders_placed", placed.size());
                    report.put("orders_refused", traffic.placed.size() - placed.size());
                    report.put("refused_statuses", traffic.placed.stream().filter(p -> p.status() != 201)
                            .collect(Collectors.groupingBy(Placed::status, TreeMap::new, Collectors.counting())).toString().replace(",", ";"));
                    report.put("orders_during_outage", duringOutage.stream().filter(p -> p.status() == 201).count());
                    report.put("outage_p95_ms", p95(duringOutage));
                    report.put("lost", lost);
                    report.put("doubled", doubled);
                    report.put("max_sms_per_order", sms.values().stream().mapToInt(Integer::intValue).max().orElse(0));
                    report.put("duplicates_absorbed", duplicates.size());
                    report.put("crash_redelivery_absorbed", duplicates.contains(crashOrder));
                    report.put("crash_order_sms", sms.getOrDefault(crashOrder, 0));
                    report.put("resent_absorbed", resent.stream().filter(duplicates::contains).count());
                    report.put("catch_up_seconds", String.format("%.1f", catchUp));
                    report.put("lag_after", lag);
                    report.put("poison_on_dlt", dead != null);
                    report.put("poison_headers_kept", dead != null && "OrderPlaced".equals(Drill.header(dead, "event-type"))
                            && Drill.header(dead, "producer") != null);
                    report.put("poison_bytes_kept", dead != null && Arrays.equals(dead.value(), poison));
                    report.put("poison_exception", dead == null ? "none" : simpleName(Drill.header(dead, "kafka_dlt-exception-fqcn")));
                    report.put("poison_dlt_partition", dead == null ? -1 : dead.partition());
                    writeReport(report);
                    report.forEach((k, v) -> log("%s = %s", k, v));

                    SoftAssertions soft = new SoftAssertions();
                    soft.assertThat(exitCode).as("exit code of the crashed notification-service").isEqualTo(137);
                    soft.assertThat(duringOutage).as("orders placed during the outage").isNotEmpty();
                    soft.assertThat(lost).as("orders without an SMS (lost)").isZero();
                    soft.assertThat(doubled).as("orders with more than one SMS (duplicates not absorbed)").isZero();
                    soft.assertThat(sms.getOrDefault(crashOrder, 0)).as("SMS for the order processed just before the crash").isEqualTo(1);
                    soft.assertThat(dead).as("the poison message on order-events-dlt").isNotNull();
                    if (dead != null) {
                        soft.assertThat(dead.value()).as("the poison message's original bytes").isEqualTo(poison);
                        soft.assertThat(Drill.header(dead, "event-type")).as("original header event-type").isEqualTo("OrderPlaced");
                        soft.assertThat(Drill.header(dead, "kafka_dlt-exception-fqcn")).endsWith("DeserializationException");
                    }
                    soft.assertThat(lag).as("consumer lag of notification-service").isZero();
                    soft.assertAll();
                }
            }
        } finally {
            inventory.stop();
            if (!Files.exists(REPORT)) {
                writeReport(report);
            }
        }
    }

    /** Exact copies (key, value, headers) of five records already on order-events: two from before the crash, three from the outage. */
    private static List<String> resend(Drill drill, TopicObserver orderEvents, OrderTraffic traffic) throws Exception {
        int last = traffic.placed.stream().mapToInt(Placed::n).max().orElse(CRASH_AFTER);
        List<String> resent = new ArrayList<>();
        for (int n : List.of(CRASH_AFTER / 4, CRASH_AFTER / 2, CRASH_AFTER + 2, CRASH_AFTER + 4, CRASH_AFTER + 6)) {
            String orderId = traffic.orderId(Math.min(n, last));
            ConsumerRecord<String, byte[]> original = find(orderEvents, orderId);
            if (original != null && !resent.contains(orderId)) {
                drill.send(new ProducerRecord<>("order-events", null, original.key(), original.value(), original.headers()));
                resent.add(orderId);
            }
        }
        return resent;
    }

    /** The first record keyed by the order ID, or (the starter sends no key) whose JSON mentions it. */
    private static ConsumerRecord<String, byte[]> find(TopicObserver observer, String orderId) {
        String needle = "\"" + orderId + "\"";
        return observer.records.stream().filter(r -> orderId.equals(r.key())
                || (r.value() != null && new String(r.value(), StandardCharsets.UTF_8).contains(needle))).findFirst().orElse(null);
    }

    /** Order IDs from "duplicate event ... for <order>, skipped" lines, one entry per absorbed delivery. */
    private static List<String> duplicateLines(List<ServiceProcess> processes, Set<String> runOrders) throws Exception {
        List<String> orders = new ArrayList<>();
        for (ServiceProcess process : processes) {
            for (String line : process.logLines()) {
                int at = line.indexOf("duplicate event ");
                String[] words = at < 0 ? new String[0] : line.substring(at).split("[ ,]+");
                if (words.length > 4 && runOrders.contains(words[4])) {
                    orders.add(words[4]);
                }
            }
        }
        return orders;
    }

    private static void await(String what, Duration timeout, BooleanSupplier condition) throws InterruptedException {
        long deadline = System.nanoTime() + timeout.toNanos();
        while (!condition.getAsBoolean()) {
            if (System.nanoTime() > deadline) {
                log("gave up waiting for %s after %d s", what, timeout.toSeconds());
                return;
            }
            Thread.sleep(500);
        }
    }

    private static void sleepUntil(long nanoTime) throws InterruptedException {
        Thread.sleep(Math.max(0, (nanoTime - System.nanoTime()) / 1_000_000));
    }

    private static long p95(List<Placed> placed) {
        List<Long> millis = placed.stream().map(Placed::millis).sorted().toList();
        return millis.isEmpty() ? 0 : millis.get((int) Math.ceil(millis.size() * 0.95) - 1);
    }

    private static String simpleName(String fqcn) {
        return fqcn == null ? "none" : fqcn.substring(fqcn.lastIndexOf('.') + 1);
    }

    private static List<String> plus(List<String> args, String extra) {
        List<String> all = new ArrayList<>(args);
        all.add(extra);
        return all;
    }

    private static void writeReport(Map<String, Object> report) throws Exception {
        Files.createDirectories(REPORT.getParent());
        Files.writeString(REPORT, "check,value\n" + report.entrySet().stream()
                .map(e -> e.getKey() + "," + e.getValue()).collect(Collectors.joining("\n")) + "\n");
    }

    private static void log(String format, Object... args) {
        System.out.println(">> " + String.format(format, args));
    }
}
