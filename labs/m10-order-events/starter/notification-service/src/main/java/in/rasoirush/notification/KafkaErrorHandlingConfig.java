package in.rasoirush.notification;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration(proxyBeanMethods = false)
class KafkaErrorHandlingConfig {

    // Same partition count as order-events: a failed record keeps its partition number on the DLT.
    @Bean
    NewTopic orderEventsDlt() {
        return TopicBuilder.name("order-events-dlt").partitions(3).replicas(1).build();
    }

    // STEP 5: a DefaultErrorHandler bean. Boot puts a CommonErrorHandler bean on its listener container
    // factory; without one, Boot's default tries 10 times without any delay, then logs and skips the record.
    //  - a DeadLetterPublishingRecoverer with two templates: byte[] -> a KafkaTemplate with ByteArraySerializer
    //    (a poison pill arrives as raw bytes), Object -> the auto-configured KafkaTemplate
    //  - an ExponentialBackOff: 500 ms, multiplier 2.0, at most 5 s apart, at most 30 s in total
    //  - InvalidPhoneNumberException as not retryable
}
