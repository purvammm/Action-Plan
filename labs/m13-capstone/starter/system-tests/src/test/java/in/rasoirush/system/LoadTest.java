package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/**
 * k6 runs load/order-flow.js, an open model (step 5), while the memory of every container or process
 * is sampled once a second. The acceptance criterion: order-flow p95 under 300 ms at the rate you ran.
 */
@Order(4)
class LoadTest {

    @Test
    void theOrderFlowHoldsP95Under300msAndEveryServiceStaysInsideItsLimit() throws Exception {
        String script = java.nio.file.Files.readString(Env.project().resolve("load/order-flow.js"));
        if (!java.util.regex.Pattern.compile("executor:\\s*['\"]constant-arrival-rate['\"]").matcher(script).find()
                || !java.util.regex.Pattern.compile("['\"]p\\(95\\)<300['\"]").matcher(script).find()) {
            Report.fail("load: load/order-flow.js has no constant-arrival-rate scenario with a p(95)<300 threshold yet (step 5)");
            assertThat(script).contains("executor: 'constant-arrival-rate'");
        }
        Checks.assumeRoutes("load");
        int rate = Env.integer("RR_LOAD_RATE", 50);
        String duration = Env.get("RR_LOAD_DURATION", "60s");
        Platform platform = Platform.current();
        Map<String, Long> peak = java.util.Collections.synchronizedMap(new LinkedHashMap<>());
        var sampler = Executors.newSingleThreadScheduledExecutor();
        sampler.scheduleAtFixedRate(() -> platform.memory().forEach((name, bytes) -> peak.merge(name, bytes, Math::max)),
                0, 1, TimeUnit.SECONDS);

        List<String> k6 = Env.local()
                ? new ArrayList<>(List.of("k6", "run", "--quiet", "-e", "BASE_URL=" + Env.url("gateway"),
                        Env.project().resolve("load/order-flow.js").toString()))
                : new ArrayList<>(List.of("docker", "run", "--rm", "--network", "rasoi-rush_default", "--memory", "512m",
                        "-v", Env.project().resolve("load") + ":/scripts:ro", "grafana/k6:2.4.0", "run", "--quiet",
                        "-e", "BASE_URL=http://gateway:8080", "/scripts/order-flow.js"));
        k6.addAll(k6.lastIndexOf("run") + 1, List.of("-e", "RATE=" + rate, "-e", "DURATION=" + duration));
        var result = Processes.run(k6, Duration.ofMinutes(15));
        sampler.shutdownNow();
        sampler.awaitTermination(30, TimeUnit.SECONDS);
        Report.write("k6-output.txt", result.output().lines().toList(), false);

        String line = result.output().lines().filter(l -> l.startsWith("K6_SUMMARY ")).findFirst().orElse(null);
        if (line == null) {
            Report.fail("load: k6 printed no summary (exit %d): %s".formatted(result.exit(), last(result.output())));
            assertThat(line).isNotNull();
        }
        JsonNode s = Http.JSON.readTree(line.substring("K6_SUMMARY ".length()));
        long orders = s.path("orders").asLong();
        long expected = (long) (rate * seconds(duration) * 0.9);
        String numbers = "%s orders at %d orders/s for %s: place-order p95 %d ms, p99 %d ms, max %d ms; product read p95 %d ms; %.2f %% failed checks, %d dropped"
                .formatted(Report.n(orders), rate, duration, s.path("orderP95").asLong(), s.path("orderP99").asLong(),
                        s.path("orderMax").asLong(), s.path("productP95").asLong(), 100 * (1 - s.path("checksRate").asDouble()),
                        s.path("dropped").asLong());
        boolean loadOk = orders >= expected && s.path("thresholdsOk").asBoolean() && s.path("orderP95").asDouble() < 300;
        if (orders < expected) {
            Report.fail("load: k6 placed %d orders, %d expected at %d orders/s: does load/order-flow.js have its constant-arrival-rate scenario and thresholds? (step 5)"
                    .formatted(orders, expected, rate));
        } else if (loadOk) {
            Report.pass("load: k6 open model, " + numbers + " (threshold p95 < 300 ms); " + Checks.hardware());
        } else {
            Report.fail("load: thresholds failed: " + numbers + "; " + Checks.hardware());
        }
        Report.write("load.md", List.of("| Rate | Orders | place-order p95 | p99 | max | product read p95 | failed | Machine |",
                "|---|---|---|---|---|---|---|---|",
                "| %d/s for %s | %s | %d ms | %d ms | %d ms | %d ms | %.2f %% | %s |".formatted(rate, duration, Report.n(orders),
                        s.path("orderP95").asLong(), s.path("orderP99").asLong(), s.path("orderMax").asLong(),
                        s.path("productP95").asLong(), 100 * (1 - s.path("checksRate").asDouble()), Checks.hardware())), false);

        memory(new LinkedHashMap<>(peak));
        assertThat(loadOk).isTrue();
    }

    private static void memory(Map<String, Long> peak) {
        ComposeFile compose = ComposeFile.load();
        List<String> rows = new ArrayList<>(List.of("| Container | Peak memory under load | mem_limit | Share |", "|---|---|---|---|"));
        List<String> services = new ArrayList<>();
        List<String> over = new ArrayList<>();
        long total = 0;
        long limits = 0;
        for (var entry : peak.entrySet()) {
            var spec = compose.service(entry.getKey());
            long limit = spec == null ? 0 : spec.memLimit();
            total += entry.getValue();
            limits += limit;
            rows.add("| %s | %s MB | %s | %s |".formatted(entry.getKey(), Checks.mb(entry.getValue()),
                    limit == 0 ? "none" : Checks.mb(limit) + " MB", limit == 0 ? "" : 100 * entry.getValue() / limit + " %"));
            if (Env.SERVICES.contains(entry.getKey())) {
                services.add("%s %s/%s".formatted(entry.getKey(), Checks.mb(entry.getValue()), Checks.mb(limit)));
            }
            if (limit > 0 && entry.getValue() > limit) {
                over.add(entry.getKey());
            }
        }
        rows.add("| total | %s MB | %s MB | |".formatted(Checks.mb(total), Checks.mb(limits)));
        Report.write("memory.md", rows, false);
        String summary = "peak during the load test (%s), in MB: %s; %d containers or processes measured, %s MB in total"
                .formatted(Platform.current().describe(), String.join(", ", services), peak.size(), Checks.mb(total));
        if (services.size() == 6 && over.isEmpty()) {
            Report.pass("memory: every service stayed below its mem_limit: " + summary);
        } else {
            Report.fail("memory: " + (over.isEmpty() ? "only " + services.size() + " of 6 services measured" : "over the limit: " + over)
                    + "; " + summary);
        }
    }

    private static double seconds(String duration) {
        return duration.endsWith("m") ? 60 * Double.parseDouble(duration.replace("m", ""))
                : Double.parseDouble(duration.replace("s", ""));
    }

    private static String last(String output) {
        List<String> lines = output.lines().toList();
        return String.join(" | ", lines.subList(Math.max(0, lines.size() - 3), lines.size()));
    }
}
