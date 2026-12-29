package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;

/** The RED dashboard is only evidence if its queries match metrics the services really export. */
@Order(9)
class ObservabilityTest {

    private static final Pattern METRIC = Pattern.compile("\\b([a-z_][a-z0-9_]*)\\s*(?=\\{|\\[)");

    @Test
    @Order(1)
    void everyDashboardQueryUsesAnExportedMetric() throws Exception {
        Checks.assumeRoutes("dashboards");
        Set<String> exported = new TreeSet<>();
        for (String service : Env.SERVICES) {
            String text = Http.get(Env.url(service) + "/actuator/prometheus").body();
            if (text != null) {
                text.lines().filter(l -> !l.startsWith("#") && !l.isBlank()).map(l -> l.split("[{ ]")[0]).forEach(exported::add);
            }
        }
        List<String> dashboards = new ArrayList<>();
        Set<String> used = new TreeSet<>();
        int panels = 0;
        int queries = 0;
        try (Stream<Path> files = Files.list(Env.project().resolve("infra/obs/grafana/dashboards"))) {
            for (Path file : files.filter(f -> f.toString().endsWith(".json")).sorted().toList()) {
                dashboards.add(file.getFileName().toString());
                for (JsonNode panel : Http.JSON.readTree(file.toFile()).path("panels")) {
                    panels++;
                    for (JsonNode target : panel.path("targets")) {
                        queries++;
                        var matcher = METRIC.matcher(target.path("expr").asString());
                        while (matcher.find()) {
                            used.add(matcher.group(1));
                        }
                    }
                }
            }
        }
        List<String> unknown = used.stream().filter(m -> !exported.contains(m)).toList();
        if (!dashboards.isEmpty() && unknown.isEmpty()) {
            Report.pass("dashboards: %s, %d panels, %d queries over %d metrics, every one exported by the services: %s"
                    .formatted(String.join(", ", dashboards), panels, queries, used.size(), String.join(", ", used)));
        } else {
            Report.fail("dashboards: %s; metrics no service exports: %s".formatted(dashboards.isEmpty() ? "none" : dashboards, unknown));
        }
        assertThat(unknown).isEmpty();
    }

    @Test
    @Order(2)
    void prometheusScrapesEveryServiceAndGrafanaServesTheDashboard() {
        if (Env.local()) {
            Report.skip("Prometheus, Grafana and Tempo: the obs profile runs only with Docker Compose");
            return;
        }
        String profiles = Env.get("RR_COMPOSE_PROFILES", "*");
        if (!profiles.equals("*") && !profiles.contains("obs")) {
            Report.skip("Prometheus, Grafana and Tempo: the obs profile was not started (RR_COMPOSE_PROFILES=" + profiles + ")");
            return;
        }
        var targets = Http.get("http://localhost:" + Env.get("PROMETHEUS_PORT", "9090") + "/api/v1/targets?state=active");
        long up = targets.status() == 200 ? Stream.iterate(0, i -> i + 1).limit(targets.json().path("data").path("activeTargets").size())
                .filter(i -> "up".equals(targets.json().path("data").path("activeTargets").get(i).path("health").asString())).count() : 0;
        var search = Http.get("http://localhost:" + Env.get("GRAFANA_PORT", "3000") + "/api/search?query=Rasoi");
        boolean dashboard = search.status() == 200 && search.body().contains("Rasoi Rush");
        if (up >= 6 && dashboard) {
            Report.pass("Prometheus scrapes %d of 6 services; Grafana serves the Rasoi Rush dashboard".formatted(up));
        } else {
            Report.fail("Prometheus: %d targets up (6 expected); Grafana dashboard found: %s".formatted(up, dashboard));
        }
        assertThat(up).isGreaterThanOrEqualTo(6);
        assertThat(dashboard).isTrue();
    }
}
