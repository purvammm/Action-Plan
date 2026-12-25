package in.rasoirush.order;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;

// On a laptop: three containers, started once per application context and shared by every test
// class that reuses the context. In CI or the course sandbox (RR_EXTERNAL_SERVICES=true) this
// configuration backs off and Spring Boot reads SPRING_DATASOURCE_URL, SPRING_DATA_REDIS_HOST/PORT
// and SPRING_KAFKA_BOOTSTRAP_SERVERS instead.
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class ContainersConfig {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:19");
    }

    @Bean
    @ServiceConnection(name = "redis")   // a GenericContainer: name the connection details Boot should create
    GenericContainer<?> valkey() {
        return new GenericContainer<>("valkey/valkey:9.2.2").withExposedPorts(6379);
    }

    @Bean
    @ServiceConnection
    KafkaContainer kafka() {
        return new KafkaContainer("apache/kafka:4.4.0");
    }
}
