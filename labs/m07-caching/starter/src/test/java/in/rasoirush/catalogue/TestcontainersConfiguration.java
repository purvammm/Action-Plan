package in.rasoirush.catalogue;

import com.redis.testcontainers.RedisContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;

/**
 * On a laptop: PostgreSQL 19 and Valkey 9.2.2 in containers, started once for the test run. With
 * RR_EXTERNAL_SERVICES=true (verify.sh, CI, the course sandbox) this configuration backs off and
 * Spring Boot connects to SPRING_DATASOURCE_URL and SPRING_DATA_REDIS_HOST/PORT instead.
 */
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:19").withDatabaseName("catalogue");
    }

    @Bean
    @ServiceConnection
    RedisContainer valkey() {
        return new RedisContainer(DockerImageName.parse("valkey/valkey:9.2.2").asCompatibleSubstituteFor("redis"));
    }
}
