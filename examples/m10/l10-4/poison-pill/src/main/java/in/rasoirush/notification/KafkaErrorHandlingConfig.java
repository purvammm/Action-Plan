package in.rasoirush.notification;

import java.util.LinkedHashMap;
import java.util.Map;

import in.rasoirush.notification.SmsGateway.InvalidPhoneNumberException;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.common.serialization.ByteArraySerializer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;
import org.springframework.kafka.core.KafkaOperations;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;
import org.springframework.kafka.listener.DeadLetterPublishingRecoverer;
import org.springframework.kafka.listener.DefaultErrorHandler;
import org.springframework.util.backoff.FixedBackOff;

@Configuration(proxyBeanMethods = false)
class KafkaErrorHandlingConfig {

    @Bean
    NewTopic orderEvents() {                   // one partition, so the blocking is easy to see
        return TopicBuilder.name("order-events").partitions(1).replicas(1).build();
    }

    @Bean
    NewTopic orderEventsDlt() {                // same partition count: a failed record keeps its partition number
        return TopicBuilder.name("order-events-dlt").partitions(1).replicas(1).build();
    }

    // Boot puts a CommonErrorHandler bean on the auto-configured listener container factory
    @Bean
    DefaultErrorHandler errorHandler(KafkaTemplate<Object, Object> kafkaTemplate,
            ProducerFactory<Object, Object> producerFactory) {
        // A record that failed deserialisation reaches the recoverer as raw bytes,
        // so the recoverer needs a byte[] template as well as the JSON one
        Map<Class<?>, KafkaOperations<?, ?>> templates = new LinkedHashMap<>();
        templates.put(byte[].class, new KafkaTemplate<>(producerFactory,
                Map.of(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class)));
        templates.put(Object.class, kafkaTemplate);
        var recoverer = new DeadLetterPublishingRecoverer(templates);  // to <topic>-dlt, same partition
        var handler = new DefaultErrorHandler(recoverer, new FixedBackOff(500L, 2L));   // 3 attempts
        handler.addNotRetryableExceptions(InvalidPhoneNumberException.class);
        return handler;
    }
}
