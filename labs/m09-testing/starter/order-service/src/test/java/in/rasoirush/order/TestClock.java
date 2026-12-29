package in.rasoirush.order;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/** 19:10 IST on 25 October 2027, for every bean that reads the time: the peak delivery fee applies. */
@TestConfiguration(proxyBeanMethods = false)
class TestClock {

    static final Instant NOW = Instant.parse("2027-10-25T13:40:00Z");

    @Bean
    @Primary
    Clock fixedClock() {
        return Clock.fixed(NOW, ZoneId.of("Asia/Kolkata"));
    }
}
