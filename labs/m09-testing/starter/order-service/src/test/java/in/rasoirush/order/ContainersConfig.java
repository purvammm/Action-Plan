package in.rasoirush.order;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * On a laptop: PostgreSQL 19 in a container, started once per application context and shared by every
 * test class that reuses the context (lesson 9.3). With RR_EXTERNAL_SERVICES=true (verify.sh, CI, the
 * course sandbox) this configuration backs off and Spring Boot connects to SPRING_DATASOURCE_URL.
 */
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class ContainersConfig {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:19").withDatabaseName("orders");
    }
}
