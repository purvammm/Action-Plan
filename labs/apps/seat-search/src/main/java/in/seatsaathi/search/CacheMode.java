package in.seatsaathi.search;

import java.util.Locale;

import org.springframework.core.env.Environment;

/**
 * {@code SEAT_CACHE}: {@code valkey} or {@code none}. When it is unset, seat-search uses Valkey
 * only if a Valkey host is configured, that is, {@code SPRING_DATA_REDIS_HOST} or {@code VALKEY_HOST}
 * names a host other than the built-in default {@code localhost}, or {@code SPRING_DATA_REDIS_URL}
 * is set. So the image starts cleanly on its own (lab05's single Pod) and uses Valkey in Compose.
 */
enum CacheMode {
    VALKEY, NONE;

    static CacheMode resolve(Environment env) {
        String configured = env.getProperty("seatsaathi.seat-cache", "auto").trim().toLowerCase(Locale.ROOT);
        return switch (configured) {
            case "valkey" -> VALKEY;
            case "none" -> NONE;
            case "auto", "" -> valkeyConfigured(env) ? VALKEY : NONE;
            default -> throw new IllegalStateException(
                    "SEAT_CACHE must be 'valkey', 'none' or unset, not '" + configured + "'");
        };
    }

    private static boolean valkeyConfigured(Environment env) {
        String url = env.getProperty("spring.data.redis.url", "");
        String host = env.getProperty("spring.data.redis.host", "localhost");
        return !url.isBlank() || (!host.isBlank() && !host.equals("localhost"));
    }
}
