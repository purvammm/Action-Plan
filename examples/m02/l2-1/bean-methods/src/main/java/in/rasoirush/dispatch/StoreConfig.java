package in.rasoirush.dispatch;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.PropertySource;

@Configuration                       // proxyBeanMethods = true is the default
@PropertySource("classpath:rasoi.properties")
@Import(DarkStoreRegistrar.class)    // a Spring Framework 7 BeanRegistrar
public class StoreConfig {

    @Bean
    public Clock clock() {
        return Clock.fixed(Instant.parse("2027-01-15T13:30:00Z"), ZoneId.of("Asia/Kolkata"));
    }

    @Bean
    public SlaTimer slaTimer() {
        return new SlaTimer(clock());    // an inter-bean method call
    }
}
