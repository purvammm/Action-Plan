package in.rasoirush.notification;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.kafka.config.TopicBuilder;

@SpringBootApplication
public class NotificationServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(NotificationServiceApplication.class, args).close();
    }

    @Bean
    NewTopic orderEvents() {          // retry and DLT topics are created by @RetryableTopic
        return TopicBuilder.name("order-events").partitions(1).replicas(1).build();
    }
}
