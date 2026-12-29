package in.rasoirush.inventory;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

/** inventory-service owns inventory-events; KafkaAdmin creates it at start-up when it does not exist yet. */
@Configuration(proxyBeanMethods = false)
class Topics {

    @Bean
    NewTopic events() {
        return TopicBuilder.name("inventory-events").partitions(3).replicas(1).build();
    }
}
