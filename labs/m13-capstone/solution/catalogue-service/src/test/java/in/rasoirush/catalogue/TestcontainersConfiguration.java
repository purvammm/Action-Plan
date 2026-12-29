package in.rasoirush.catalogue;

import com.redis.testcontainers.RedisContainer;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.postgresql.PostgreSQLContainer;

// On a laptop: PostgreSQL 19 and Valkey 9.2.2 in containers. With RR_EXTERNAL_SERVICES=true this
// backs off and the tests use SPRING_DATASOURCE_URL and SPRING_DATA_REDIS_HOST/PORT.
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:19");
    }

    @Bean
    @ServiceConnection(name = "redis")
    RedisContainer valkey() {
        return new RedisContainer("valkey/valkey:9.2.2");
    }
}
