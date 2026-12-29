package in.rasoirush.notification;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * On a laptop: Kafka 4.4 and PostgreSQL 19 in containers, started once for the test run. With
 * RR_EXTERNAL_SERVICES=true this configuration backs off and Spring Boot connects to
 * SPRING_KAFKA_BOOTSTRAP_SERVERS and SPRING_DATASOURCE_URL instead.
 */
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    KafkaContainer kafka() {
        return new KafkaContainer("apache/kafka:4.4.0");
    }

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:19").withDatabaseName("rasoi");
    }
}
