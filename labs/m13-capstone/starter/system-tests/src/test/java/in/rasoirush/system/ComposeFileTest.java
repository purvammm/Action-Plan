package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.TreeSet;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;

/** One command must start the stack on a laptop, inside a known memory budget (step 4). */
@Order(1)
class ComposeFileTest {

    static final List<String> PLATFORM = List.of("postgres", "valkey", "kafka", "paysetu", "gateway", "catalogue-service",
            "inventory-service", "order-service", "payment-service", "notification-service");

    @Test
    void everyContainerHasAProfileAMemoryLimitAndThePlatformHasHealthChecks() {
        ComposeFile compose = ComposeFile.load();
        List<String> problems = new ArrayList<>();
        PLATFORM.stream().filter(name -> compose.service(name) == null).forEach(name -> problems.add(name + " is missing"));
        long total = 0;
        var profiles = new TreeSet<String>();
        for (var service : compose.services().values()) {
            profiles.addAll(service.profiles());
            if (service.profiles().isEmpty()) {
                problems.add(service.name() + " has no profile");
            }
            if (service.memLimit() == 0) {
                problems.add(service.name() + " has no mem_limit");
            }
            total += service.memLimit();
            String image = service.image();
            if (image == null && !service.builds() || image != null && (!image.contains(":") || image.endsWith(":latest"))) {
                problems.add(service.name() + " has no pinned image");
            }
        }
        long checked = 0;
        for (String name : PLATFORM) {
            var service = compose.service(name);
            if (service != null && !service.hasHealthcheck()) {
                problems.add(name + " has no healthcheck");
            }
            checked += service != null && service.hasHealthcheck() ? 1 : 0;
        }
        for (String name : Env.SERVICES) {
            var service = compose.service(name);
            if (service == null) {
                continue;
            }
            if (service.waitsForHealthy().isEmpty()) {
                problems.add(name + " does not wait for healthy infrastructure (depends_on ... condition: service_healthy)");
            }
            String options = service.environment("JAVA_TOOL_OPTIONS");
            if (options == null || !options.contains("MaxRAMPercentage")) {
                problems.add(name + " does not size its heap from the limit (JAVA_TOOL_OPTIONS with -XX:MaxRAMPercentage)");
            }
        }
        if (problems.isEmpty()) {
            Report.pass("compose.yaml: %d containers in the profiles %s; every one has a mem_limit (%s MB in total) and a pinned image; "
                    .formatted(compose.services().size(), String.join(", ", profiles), Checks.mb(total))
                    + "the %d platform containers have health checks, and the 6 services wait for healthy infrastructure and size their heap with MaxRAMPercentage"
                            .formatted(checked));
        } else {
            Report.fail("compose.yaml: %d problems (step 4): %s".formatted(problems.size(),
                    String.join("; ", problems.subList(0, Math.min(6, problems.size()))) + (problems.size() > 6 ? "; ..." : "")));
        }
        assertThat(problems).isEmpty();
    }
}
