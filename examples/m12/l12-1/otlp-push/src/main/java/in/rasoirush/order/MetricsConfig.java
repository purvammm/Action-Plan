package in.rasoirush.order;

import io.micrometer.core.instrument.config.MeterFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class MetricsConfig {

    /** A safety net, not a fix: after 100 order IDs, new rasoi.tracking.polls series are dropped. */
    @Bean
    MeterFilter capTrackingSeries() {
        return MeterFilter.maximumAllowableTags("rasoi.tracking.polls", "orderId", 100, MeterFilter.deny());
    }
}
