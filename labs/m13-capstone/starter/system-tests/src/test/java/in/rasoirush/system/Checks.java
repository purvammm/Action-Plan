package in.rasoirush.system;

import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.lang.management.ManagementFactory;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.UUID;

/** Shared by the system tests. */
final class Checks {

    private static Boolean routes;

    private Checks() {
    }

    /** Does the gateway route orders and product reads yet (steps 2 and 3)? Asked once per run. */
    static synchronized boolean routes() {
        if (routes == null) {
            var product = Http.get(Env.url("gateway") + "/api/catalogue/products/RR-SKU-0042");
            var order = Http.placeOrder("route-check-" + UUID.randomUUID(), "route-check", "PNQ-BANER", "RR-SKU-0042", 0, "x@upi");
            routes = product.status() == 200 && order.status() == 400;     // 400: order-service rejected quantity 0
        }
        return routes;
    }

    static void assumeRoutes(String check) {
        if (!routes()) {
            Report.skip(check + ": needs the gateway routes (steps 2 and 3)");
        }
        assumeTrue(routes(), "the gateway does not route /api/orders and /api/catalogue yet");
    }

    /** The value of one Prometheus sample line, or 0. */
    static double metric(String service, String name, String... labels) {
        String text = Http.get(Env.url(service) + "/actuator/prometheus").body();
        return text == null ? 0 : text.lines()
                .filter(l -> l.startsWith(name + "{") && java.util.Arrays.stream(labels).allMatch(l::contains))
                .mapToDouble(l -> Double.parseDouble(l.substring(l.lastIndexOf(' ') + 1))).sum();
    }

    /** "8 CPUs (Intel Xeon ...), 30 GB RAM, Linux x86_64": what every measured number is qualified with. */
    static String hardware() {
        String cpu = "";
        try {
            Path info = Path.of("/proc/cpuinfo");
            if (Files.exists(info)) {
                cpu = Files.readAllLines(info).stream().filter(l -> l.startsWith("model name")).findFirst()
                        .map(l -> " (" + l.substring(l.indexOf(':') + 1).trim().replaceAll("\\s+", " ") + ")").orElse("");
            }
        } catch (Exception ignored) {
            // the CPU model is optional
        }
        var os = (com.sun.management.OperatingSystemMXBean) ManagementFactory.getOperatingSystemMXBean();
        return String.format(Locale.ROOT, "%d CPUs%s, %d GB RAM, %s %s", Runtime.getRuntime().availableProcessors(), cpu,
                Math.round(os.getTotalMemorySize() / 1073741824.0), System.getProperty("os.name"), System.getProperty("os.arch"));
    }

    static String mb(long bytes) {
        return Report.n(Math.round(bytes / 1048576.0));
    }
}
