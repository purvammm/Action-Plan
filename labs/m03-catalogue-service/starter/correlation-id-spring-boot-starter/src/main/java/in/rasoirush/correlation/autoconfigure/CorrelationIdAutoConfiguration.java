package in.rasoirush.correlation.autoconfigure;

import in.rasoirush.correlation.CorrelationIdFilter;

import org.springframework.context.annotation.Bean;

/**
 * Registers {@link CorrelationIdFilter} in every servlet application that has the starter on its
 * classpath. Boot finds this class through
 * META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports, never through
 * component scanning: the package in.rasoirush.correlation is outside every service's scan.
 */
// STEP 3: make this class an auto-configuration (lesson 3.2) that
//   - is an @AutoConfiguration,
//   - applies only in a servlet web application (@ConditionalOnWebApplication, Type.SERVLET),
//   - can be switched off with rasoi.correlation-id.enabled=false, and is on when the property
//     is missing (@ConditionalOnBooleanProperty with matchIfMissing = true),
//   - binds CorrelationIdProperties (@EnableConfigurationProperties).
// Give the bean method @ConditionalOnMissingBean(CorrelationIdFilter.class), so a filter that the
// application defines wins. Then list the class in the AutoConfiguration.imports file.
public class CorrelationIdAutoConfiguration {

    @Bean
    CorrelationIdFilter correlationIdFilter(CorrelationIdProperties properties) {
        return new CorrelationIdFilter(properties.header());
    }
}
