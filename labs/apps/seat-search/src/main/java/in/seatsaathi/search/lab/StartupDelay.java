package in.seatsaathi.search.lab;

import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Lab switch {@code SS_STARTUP_DELAY_SECONDS} (default 0): a slow start.
 *
 * <p>The delay runs after the beans are created and before the web servers open ports 8080 and
 * 8081, so every probe sees "connection refused" until it ends, like a JVM that needs minutes to
 * warm up. Used to show why slow services need a startup probe rather than a long
 * {@code initialDelaySeconds}.
 */
@Component
class StartupDelay implements SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(StartupDelay.class);

    private final long seconds;

    StartupDelay(@Value("${SS_STARTUP_DELAY_SECONDS:0}") String seconds) {
        this.seconds = seconds.isBlank() ? 0 : Long.parseLong(seconds.trim());
        if (this.seconds < 0) {
            throw new IllegalArgumentException("SS_STARTUP_DELAY_SECONDS must be 0 or more, not " + seconds);
        }
    }

    @Override
    public void afterSingletonsInstantiated() {
        if (seconds == 0) {
            return;
        }
        log.warn("Lab switch SS_STARTUP_DELAY_SECONDS={}: delaying start-up; ports 8080 and 8081 open afterwards",
                seconds);
        try {
            Thread.sleep(Duration.ofSeconds(seconds));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        log.warn("Lab switch SS_STARTUP_DELAY_SECONDS: delay over, starting the web servers");
    }
}
