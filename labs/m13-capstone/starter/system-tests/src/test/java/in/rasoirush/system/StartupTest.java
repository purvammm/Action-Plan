package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;

/**
 * P4's start-up comparison: each service started twice as a plain JVM and twice with the AOT cache that
 * "Stack start" trained, as an extra instance next to the running stack, on this machine's JDK.
 */
@Order(8)
class StartupTest {

    private static final Pattern STARTED = Pattern.compile("Started \\w+ in [0-9.]+ seconds \\(process running for ([0-9.]+)\\)");

    @Test
    void theAotCacheStartsEveryServiceFaster() throws Exception {
        Checks.assumeRoutes("start-up");
        Path run = Env.runDir();
        List<String> rows = new ArrayList<>(List.of("| Service | JVM | JVM + AOT cache | Saving |", "|---|---|---|---|"));
        List<String> line = new ArrayList<>();
        List<Double> savings = new ArrayList<>();
        List<String> ignored = new ArrayList<>();
        boolean started = true;
        for (String service : Env.SERVICES) {
            // The faster of two starts each, alternating: a shared machine adds noise, never speed.
            double plain = fastest(start(service, run, false), 0);
            double cached = fastest(start(service, run, true), 0);
            plain = fastest(plain, start(service, run, false));
            cached = fastest(cached, start(service, run, true));
            double saving = plain > 0 && cached > 0 ? 100 * (plain - cached) / plain : 0;
            started &= plain > 0 && cached > 0;
            if (Files.readString(run.resolve("start-up-" + service + "-aot.log")).matches("(?s).*\\[error\\s*\\]\\[aot.*")) {
                ignored.add(service);                                            // the JVM fell back to starting without the cache
            }
            savings.add(saving);
            rows.add(String.format(Locale.ROOT, "| %s | %.2f s | %.2f s | %.0f %% |", service, plain, cached, saving));
            line.add(String.format(Locale.ROOT, "%s %.2f -> %.2f s", service, plain, cached));
        }
        Report.write("start-up.md", rows, false);
        double median = savings.stream().sorted().toList().get(savings.size() / 2);
        String numbers = String.format(Locale.ROOT, "%s; median saving %.0f %%; %s", String.join(", ", line), median, Checks.hardware());
        boolean ok = started && ignored.isEmpty() && median >= 20;
        if (ok) {
            Report.pass("start-up, JVM vs AOT cache (process start to \"Started\", the faster of two starts each, next to the running stack): " + numbers);
        } else {
            Report.fail("start-up: %s: %s".formatted(!started ? "a service did not start" : !ignored.isEmpty()
                    ? "the JVM ignored the AOT cache of " + ignored : "the AOT cache saved less than 20 %", numbers));
        }
        assertThat(ok).isTrue();
    }

    private static double fastest(double a, double b) {
        return a <= 0 ? b : b <= 0 ? a : Math.min(a, b);
    }

    /** Seconds from process start to Spring's "Started ... (process running for N)". */
    private static double start(String service, Path run, boolean aot) throws Exception {
        Path dir = run.resolve(service);
        List<String> command = new ArrayList<>(List.of(Processes.java()));
        command.addAll(Stack.jvmFlags(service));
        if (aot) {
            command.add("-XX:AOTCache=" + dir.resolve("app.aot"));
        }
        command.addAll(List.of("-jar", dir.resolve(service + ".jar").toString(), "--server.port=0",
                "--RR_PG_HOST=" + Env.get("RR_PG_HOST", "localhost"), "--RR_PG_PORT=" + Env.get("RR_PG_PORT", "5432"),
                "--POSTGRES_USER=" + Env.pgUser(), "--POSTGRES_PASSWORD=" + Env.pgPassword(),
                "--RR_REDIS_PORT=" + Env.get("RR_REDIS_PORT", Env.get("REDIS_PORT", "6379")), "--RR_KAFKA_BOOTSTRAP=" + Env.kafka(),
                "--RR_PAYSETU_URL=" + Env.url("paysetu"), "--RR_CATALOGUE_URL=" + Env.url("catalogue-service"),
                "--RR_INVENTORY_URL=" + Env.url("inventory-service"), "--RR_PAYMENT_URL=" + Env.url("payment-service"),
                "--RR_ORDER_URL=" + Env.url("order-service")));
        Path log = run.resolve("start-up-" + service + (aot ? "-aot" : "-jvm") + ".log");
        Files.deleteIfExists(log);
        Process process = Processes.launch(command, log);
        try {
            Instant until = Instant.now().plus(Duration.ofSeconds(90));
            while (Instant.now().isBefore(until) && process.isAlive()) {
                var started = Files.exists(log) ? Files.readAllLines(log).stream().map(STARTED::matcher).filter(m -> m.find()).findFirst()
                        : java.util.Optional.<java.util.regex.Matcher>empty();
                if (started.isPresent()) {
                    return Double.parseDouble(started.get().group(1));
                }
                Platform.pause(100);
            }
            return -1;
        } finally {
            Processes.stop(process.pid(), Duration.ofSeconds(15));       // SIGTERM: Kafka consumers leave their group cleanly
        }
    }
}
