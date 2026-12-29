package in.rasoirush.notification;

import java.util.LinkedHashMap;
import java.util.Map;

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
import org.springframework.util.backoff.ExponentialBackOff;

@Configuration(proxyBeanMethods = false)
class KafkaErrorHandlingConfig {

    // Same partition count as order-events: a failed record keeps its partition number on the DLT.
    @Bean
    NewTopic orderEventsDlt() {
        return TopicBuilder.name("order-events-dlt").partitions(3).replicas(1).build();
    }

    // Boot puts a CommonErrorHandler bean on the auto-configured listener container factory.
    @Bean
    DefaultErrorHandler errorHandler(KafkaTemplate<Object, Object> kafkaTemplate,
            ProducerFactory<Object, Object> producerFactory) {
        // A poison pill reaches the recoverer as the raw bytes ErrorHandlingDeserializer kept, so the
        // recoverer needs a byte[] template next to the JSON one.
        Map<Class<?>, KafkaOperations<?, ?>> templates = new LinkedHashMap<>();
        templates.put(byte[].class, new KafkaTemplate<>(producerFactory,
                Map.of(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class)));
        templates.put(Object.class, kafkaTemplate);
        var recoverer = new DeadLetterPublishingRecoverer(templates);   // to order-events-dlt, same partition

        // 0.5 s, 1 s, 2 s, 4 s, then 5 s apart, for at most 30 s: a provider blip passes, the partition
        // waits far less than max.poll.interval.ms (5 minutes).
        var backOff = new ExponentialBackOff(500L, 2.0);
        backOff.setMaxInterval(5_000L);
        backOff.setMaxElapsedTime(30_000L);

        var handler = new DefaultErrorHandler(recoverer, backOff);
        handler.addNotRetryableExceptions(InvalidPhoneNumberException.class);
        return handler;
    }
}
