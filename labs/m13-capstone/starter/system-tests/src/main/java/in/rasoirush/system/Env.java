package in.rasoirush.system;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Where the stack is and how to reach it. Values come from RR_RUN_DIR/stack.env (written by
 * "Stack start"), then from the environment, then from the laptop defaults (Docker Compose on the
 * ports of labs/CONVENTIONS.md).
 */
public final class Env {

    public static final List<String> SERVICES = List.of("gateway", "catalogue-service", "inventory-service", "order-service",
            "payment-service", "notification-service");

    private static final Map<String, String> DEFAULT_URLS = Map.of(
            "gateway", "http://localhost:8080", "catalogue-service", "http://localhost:8081",
            "inventory-service", "http://localhost:8082", "order-service", "http://localhost:8083",
            "payment-service", "http://localhost:8084", "notification-service", "http://localhost:8085",
            "paysetu", "http://localhost:8089");

    private static Map<String, String> values;

    private Env() {
    }

    public static synchronized String get(String key, String fallback) {
        if (values == null) {
            values = new HashMap<>(System.getenv());
            Path stackEnv = runDir().resolve("stack.env");
            if (Files.exists(stackEnv)) {
                try {
                    for (String line : Files.readAllLines(stackEnv)) {
                        int eq = line.indexOf('=');
                        if (eq > 0 && !line.startsWith("#")) {
                            values.put(line.substring(0, eq).trim(), line.substring(eq + 1).trim());
                        }
                    }
                } catch (IOException e) {
                    throw new UncheckedIOException(e);
                }
            }
        }
        String value = values.get(key);
        return value == null || value.isBlank() ? fallback : value;
    }

    /** Forget the cached values, after "Stack start" has written a new stack.env. */
    public static synchronized void reload() {
        values = null;
    }

    /** The capstone project: the folder with compose.yaml (the working directory or its parent). */
    public static Path project() {
        String configured = System.getenv("RR_PROJECT_DIR");
        if (configured != null && !configured.isBlank()) {
            return Path.of(configured).toAbsolutePath().normalize();
        }
        Path here = Path.of("").toAbsolutePath();
        return Files.exists(here.resolve("compose.yaml")) || here.getParent() == null ? here : here.getParent();
    }

    public static Path runDir() {
        String configured = System.getenv("RR_RUN_DIR");
        return configured != null && !configured.isBlank() ? Path.of(configured).toAbsolutePath()
                : project().resolve("system-tests/target/stack");
    }

    public static Path reportDir() {
        return project().resolve("system-tests/target/system-report");
    }

    public static boolean local() {
        return "local".equals(get("RR_PLATFORM", "true".equals(System.getenv("RR_EXTERNAL_SERVICES")) ? "local" : "compose"));
    }

    /** Base URL of a service, or of "paysetu". */
    public static String url(String service) {
        String key = "RR_" + service.replace("-service", "").toUpperCase().replace('-', '_') + "_URL";
        String fallback = switch (service) {                                   // the host ports of .env
            case "gateway" -> "http://localhost:" + get("GATEWAY_PORT", "8080");
            case "paysetu" -> "http://localhost:" + get("PAYSETU_PORT", "8089");
            default -> DEFAULT_URLS.get(service);
        };
        return get(key, fallback);
    }

    public static String jdbcUrl(String database) {
        return "jdbc:postgresql://" + get("RR_PG_HOST", "localhost") + ":" + get("RR_PG_PORT", get("POSTGRES_PORT", "5432")) + "/" + database;
    }

    public static String pgUser() {
        return get("POSTGRES_USER", "rasoi");
    }

    public static String pgPassword() {
        return get("POSTGRES_PASSWORD", "rasoi");
    }

    public static String kafka() {
        return get("RR_KAFKA_BOOTSTRAP", "localhost:" + get("KAFKA_PORT", "9092"));
    }

    public static int integer(String key, int fallback) {
        return Integer.parseInt(get(key, Integer.toString(fallback)));
    }

    public static String database(String service) {
        return switch (service) {
            case "catalogue-service" -> "catalogue";
            case "inventory-service" -> "inventory";
            case "order-service" -> "orders";
            case "payment-service" -> "payments";
            case "notification-service" -> "notifications";
            default -> null;
        };
    }
}
