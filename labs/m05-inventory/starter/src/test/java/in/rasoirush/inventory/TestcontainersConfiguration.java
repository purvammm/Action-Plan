package in.rasoirush.inventory;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * On a laptop: PostgreSQL 19 in a container, started once for the test run. With
 * RR_EXTERNAL_SERVICES=true (verify.sh, CI, the course sandbox) this configuration backs off and
 * Spring Boot connects to SPRING_DATASOURCE_URL instead.
 */
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:19").withDatabaseName("inventory");
    }
}
