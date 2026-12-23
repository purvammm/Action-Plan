package in.seatsaathi.search;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.data.redis.core.StringRedisTemplate;

import io.micrometer.core.instrument.MeterRegistry;
import tools.jackson.databind.json.JsonMapper;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(SeatSearchConfig.SeatSearchProperties.class)
class SeatSearchConfig {

    private static final Logger log = LoggerFactory.getLogger(SeatSearchConfig.class);

    /**
     * @param seatCache      {@code SEAT_CACHE}: valkey, none, or auto (the default; see {@link CacheMode})
     * @param cacheTtl       how long a cached answer lives in Valkey
     * @param inventoryDelay the simulated bus-operator inventory call on a cache miss
     */
    @ConfigurationProperties("seatsaathi")
    record SeatSearchProperties(
            @DefaultValue("auto") String seatCache,
            @DefaultValue("5s") Duration cacheTtl,
            @DefaultValue("25ms") Duration inventoryDelay) {
    }

    @Bean
    SeatSearchService seatSearchService(Environment env, SeatSearchProperties props,
            ObjectProvider<StringRedisTemplate> redis, JsonMapper json, MeterRegistry meters) {
        CacheMode mode = CacheMode.resolve(env);
        SeatCache cache = mode == CacheMode.VALKEY
                ? new ValkeySeatCache(redis.getObject(), json, props.cacheTtl())
                : null;
        if (cache == null) {
            log.info("Seat cache: none (no Valkey host configured, or SEAT_CACHE=none); seat holds are not shown");
        } else {
            log.info("Seat cache: Valkey at {}:{}, answers cached for {}",
                    env.getProperty("spring.data.redis.host"), env.getProperty("spring.data.redis.port"),
                    props.cacheTtl());
        }
        return new SeatSearchService(cache, props.inventoryDelay(), hostname(), meters);
    }

    /** Reported as the {@code seatCache} component of {@code /actuator/health}. */
    @Bean
    HealthIndicator seatCacheHealthIndicator(SeatSearchService service) {
        return () -> service.cache()
                .map(cache -> {
                    try {
                        cache.ping();
                        return Health.up().withDetail("mode", "valkey").build();
                    } catch (RuntimeException e) {
                        return Health.down().withDetail("mode", "valkey").withException(e).build();
                    }
                })
                .orElseGet(() -> Health.up().withDetail("mode", "none").build());
    }

    private static String hostname() {
        String fromEnv = System.getenv("HOSTNAME");
        if (fromEnv != null && !fromEnv.isBlank()) {
            return fromEnv;
        }
        try {
            return InetAddress.getLocalHost().getHostName();
        } catch (UnknownHostException e) {
            return "unknown";
        }
    }
}
