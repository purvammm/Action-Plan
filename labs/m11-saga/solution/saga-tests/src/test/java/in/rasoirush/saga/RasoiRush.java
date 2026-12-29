package in.rasoirush.saga;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import in.rasoirush.inventory.InventoryServiceApplication;
import in.rasoirush.order.OrderServiceApplication;
import in.rasoirush.outbox.RelayChaos;
import in.rasoirush.payment.PaymentServiceApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * The three services as three Spring application contexts in this JVM, each with its own database, port,
 * Kafka clients and tracer, and PaySetu's sandbox in WireMock. Faster to start than three processes, and
 * the tests can reach into each service's database. On a laptop the same jars run as three processes.
 */
final class RasoiRush implements AutoCloseable {

    final Infrastructure infra;
    final PaySetuSandbox paySetu;
    final ConfigurableApplicationContext payment;
    final ConfigurableApplicationContext order;
    final ConfigurableApplicationContext inventory;
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(2)).build();
    private final URI orders;

    private RasoiRush(Infrastructure infra) {
        this.infra = infra;
        this.paySetu = new PaySetuSandbox();
        this.payment = run(PaymentServiceApplication.builder(), "payments", "--paysetu.base-url=" + paySetu.baseUrl());
        String paymentUrl = "http://localhost:" + port(payment);
        paySetu.webhookTo(paymentUrl + "/paysetu/webhooks");
        this.order = run(OrderServiceApplication.builder(), "orders", "--spring.http.serviceclient.payment.base-url=" + paymentUrl,
                "--rr.saga.payment-deadline=3s", "--rr.saga.sweep-interval=500ms");
        this.inventory = run(InventoryServiceApplication.builder(), "inventory");
        this.orders = URI.create("http://localhost:" + port(order) + "/orders");
    }

    static RasoiRush start() throws Exception {
        return new RasoiRush(Infrastructure.start());
    }

    private ConfigurableApplicationContext run(SpringApplicationBuilder builder, String database, String... extra) {
        List<String> args = new ArrayList<>(List.of("--server.port=0", "--spring.main.banner-mode=off",
                "--spring.kafka.bootstrap-servers=" + infra.kafka(), "--spring.datasource.url=" + infra.jdbcUrl(database),
                "--spring.datasource.username=" + infra.user(), "--spring.datasource.password=" + infra.password(),
                "--rr.outbox.poll-interval=50ms", "--management.opentelemetry.tracing.export.schedule-delay=200ms",
                "--logging.level.root=WARN", "--logging.level.org.flywaydb.core.internal.database.base.Database=ERROR",
                "--logging.level.org.springframework.kafka.listener=ERROR", "--logging.level.org.apache.kafka=ERROR",
                "--logging.level.in.rasoirush.outbox=OFF"));
        args.addAll(List.of(extra));
        return builder.sources(Spans.class).run(args.toArray(String[]::new));
    }

    private static int port(ConfigurableApplicationContext context) {
        return Integer.parseInt(context.getEnvironment().getProperty("local.server.port"));
    }

    JdbcClient db(ConfigurableApplicationContext context) {
        return context.getBean(JdbcClient.class);
    }

    /** POST /orders as the gateway would send it, optionally with a traceparent; returns the status code. */
    int place(String orderId, String customer, String vpa, String store, String sku, int quantity, String traceparent) {
        var request = HttpRequest.newBuilder(orders).timeout(Duration.ofSeconds(10)).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("""
                        {"orderId":"%s","customer":"%s","vpa":"%s","store":"%s","sku":"%s","quantity":%d}"""
                        .formatted(orderId, customer, vpa, store, sku, quantity)));
        if (traceparent != null) {
            request.header("traceparent", traceparent);
        }
        try {
            return http.send(request.build(), HttpResponse.BodyHandlers.discarding()).statusCode();
        } catch (Exception e) {
            return -1;
        }
    }

    /** The saga state of an order, or null before it exists. */
    String saga(String orderId) {
        return db(order).sql("select state from saga where order_id = ?").param(orderId).query(String.class).optional().orElse(null);
    }

    void relayCrashEvery(int batches) {
        for (var context : List.of(order, inventory, payment)) {
            context.getBean(RelayChaos.class).crashEvery(batches);
        }
    }

    int relayCrashes() {
        return List.of(order, inventory, payment).stream().mapToInt(c -> c.getBean(RelayChaos.class).crashes()).sum();
    }

    int relayResentRows() {
        return List.of(order, inventory, payment).stream().mapToInt(c -> c.getBean(RelayChaos.class).resentRows()).sum();
    }

    /** Waits until earlier tests' events have all been relayed and handled, so their spans do not mix in. */
    void quiet() throws InterruptedException {
        Wait.until(Duration.ofSeconds(30), () -> pendingOutboxRows() == 0 && paySetu.webhooksDue.get() == 0);
        Thread.sleep(1500);
    }

    long pendingOutboxRows() {
        return List.of(order, inventory, payment).stream()
                .mapToLong(c -> db(c).sql("select count(*) from outbox where published_at is null").query(Long.class).single()).sum();
    }

    @Override
    public void close() throws Exception {
        for (var context : List.of(order, inventory, payment)) {
            context.close();
        }
        paySetu.close();
        infra.close();
    }
}
