package in.rasoirush.dispatch;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)   // "lite" mode: no CGLIB subclass
public class LiteStoreConfig {

    @Bean
    public Clock clock() {
        return Clock.fixed(Instant.parse("2027-01-15T13:30:00Z"), ZoneId.of("Asia/Kolkata"));
    }

    @Bean
    public SlaTimer slaTimer() {
        return new SlaTimer(clock());    // now a plain Java call: a second Clock
    }

    @Bean
    public SlaTimer injectedSlaTimer(Clock clock) {   // the lite-mode way: ask for the bean
        return new SlaTimer(clock);
    }
}
