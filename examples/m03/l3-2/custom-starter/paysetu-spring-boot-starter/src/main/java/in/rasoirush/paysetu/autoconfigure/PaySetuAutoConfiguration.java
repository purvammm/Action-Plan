package in.rasoirush.paysetu.autoconfigure;

import java.util.Objects;

import in.rasoirush.paysetu.HttpPaySetuClient;
import in.rasoirush.paysetu.PaySetuClient;
import io.micrometer.core.instrument.MeterRegistry;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// After Boot's meter registry, so that @ConditionalOnBean(MeterRegistry.class) can see it.
// Alphabetically, in.rasoirush... would otherwise be evaluated before org.springframework...
@AutoConfiguration(afterName = "org.springframework.boot.micrometer.metrics.autoconfigure.CompositeMeterRegistryAutoConfiguration")
@ConditionalOnBooleanProperty(name = "rasoi.paysetu.enabled", matchIfMissing = true)
@EnableConfigurationProperties(PaySetuProperties.class)
public class PaySetuAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean(PaySetuClient.class)     // any client the application defines wins
    @ConditionalOnProperty(prefix = "rasoi.paysetu", name = "base-url")
    HttpPaySetuClient paySetuClient(PaySetuProperties properties) {
        return new HttpPaySetuClient(properties.baseUrl(),
                Objects.requireNonNull(properties.merchantId(), "rasoi.paysetu.merchant-id is required"),
                properties.timeout());
    }

    // Boot reads this annotation from the bytecode (ASM) before it loads the class,
    // so the MeterRegistry reference is safe in applications without Micrometer.
    @Configuration(proxyBeanMethods = false)
    @ConditionalOnClass(MeterRegistry.class)
    static class MetricsConfiguration {

        @Bean
        @ConditionalOnBean(MeterRegistry.class)
        PaySetuMetrics paySetuMetrics(MeterRegistry registry) {
            return new PaySetuMetrics(registry);
        }
    }
}
