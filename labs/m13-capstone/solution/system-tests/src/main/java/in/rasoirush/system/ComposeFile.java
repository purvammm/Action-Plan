package in.rasoirush.system;

import java.io.IOException;
import java.io.Reader;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.yaml.snakeyaml.Yaml;

/** compose.yaml, read with SnakeYAML: the single source of the stack's memory limits and JVM flags. */
public final class ComposeFile {

    public record Service(String name, Map<String, Object> spec) {
        public List<String> profiles() {
            return spec.get("profiles") instanceof List<?> list ? list.stream().map(String::valueOf).toList() : List.of();
        }

        /** mem_limit in bytes, or 0 when there is none. */
        public long memLimit() {
            Object limit = spec.get("mem_limit");
            return limit == null ? 0 : bytes(String.valueOf(limit));
        }

        public boolean hasHealthcheck() {
            return spec.get("healthcheck") instanceof Map<?, ?> check && !Boolean.TRUE.equals(check.get("disable"));
        }

        public String image() {
            return spec.get("image") == null ? null : String.valueOf(spec.get("image"));
        }

        public boolean builds() {
            return spec.containsKey("build");
        }

        public String environment(String key) {
            return switch (spec.get("environment")) {
                case Map<?, ?> map when map.get(key) != null -> String.valueOf(map.get(key));
                case List<?> list -> list.stream().map(String::valueOf).filter(e -> e.startsWith(key + "="))
                        .map(e -> e.substring(key.length() + 1)).findFirst().orElse(null);
                case null, default -> null;
            };
        }

        /** Services this one waits for until they are healthy. */
        public List<String> waitsForHealthy() {
            List<String> healthy = new ArrayList<>();
            if (spec.get("depends_on") instanceof Map<?, ?> map) {
                map.forEach((name, condition) -> {
                    if (condition instanceof Map<?, ?> c && "service_healthy".equals(c.get("condition"))) {
                        healthy.add(String.valueOf(name));
                    }
                });
            }
            return healthy;
        }
    }

    private final Map<String, Service> services = new LinkedHashMap<>();

    @SuppressWarnings("unchecked")
    public ComposeFile(Path file) {
        try (Reader reader = Files.newBufferedReader(file)) {
            Map<String, Object> root = new Yaml().load(reader);
            Object all = root == null ? null : root.get("services");
            if (all instanceof Map<?, ?> map) {
                map.forEach((name, spec) -> services.put(String.valueOf(name),
                        new Service(String.valueOf(name), spec instanceof Map ? (Map<String, Object>) spec : Map.of())));
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public static ComposeFile load() {
        return new ComposeFile(Env.project().resolve("compose.yaml"));
    }

    public Map<String, Service> services() {
        return services;
    }

    public Service service(String name) {
        return services.get(name);
    }

    /** "512m" -> 536870912. Compose accepts b, k, m and g suffixes. */
    public static long bytes(String value) {
        String v = value.trim().toLowerCase(Locale.ROOT).replace("b", "");
        long unit = switch (v.isEmpty() ? ' ' : v.charAt(v.length() - 1)) {
            case 'k' -> 1L << 10;
            case 'm' -> 1L << 20;
            case 'g' -> 1L << 30;
            default -> 1;
        };
        String digits = unit == 1 ? v : v.substring(0, v.length() - 1);
        return Math.round(Double.parseDouble(digits) * unit);
    }
}
