package in.rasoirush.correlation.autoconfigure;

import in.rasoirush.correlation.CorrelationIdFilter;

import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication.Type;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;

/**
 * Registers {@link CorrelationIdFilter} in every servlet application that has the starter on its
 * classpath. Boot finds this class through
 * META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports, never through
 * component scanning: the package in.rasoirush.correlation is outside every service's scan.
 */
@AutoConfiguration
@ConditionalOnWebApplication(type = Type.SERVLET)
@ConditionalOnBooleanProperty(name = "rasoi.correlation-id.enabled", matchIfMissing = true)
@EnableConfigurationProperties(CorrelationIdProperties.class)
public class CorrelationIdAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean(CorrelationIdFilter.class)   // a filter the application defines wins
    CorrelationIdFilter correlationIdFilter(CorrelationIdProperties properties) {
        return new CorrelationIdFilter(properties.header());
    }
}
