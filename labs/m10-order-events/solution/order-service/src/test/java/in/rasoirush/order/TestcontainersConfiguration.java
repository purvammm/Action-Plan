package in.rasoirush.order;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.kafka.KafkaContainer;

/**
 * On a laptop: Kafka 4.4 in a container, started once for the test run. With RR_EXTERNAL_SERVICES=true
 * (verify.sh, CI, the course sandbox) this configuration backs off and Spring Boot connects to
 * SPRING_KAFKA_BOOTSTRAP_SERVERS instead.
 */
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    KafkaContainer kafka() {
        return new KafkaContainer("apache/kafka:4.4.0");
    }
}
