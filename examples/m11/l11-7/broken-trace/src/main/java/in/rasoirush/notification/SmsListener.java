package in.rasoirush.notification;

import java.nio.charset.StandardCharsets;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "rr.service", havingValue = "notification")
class SmsListener {

    private static final Logger log = LoggerFactory.getLogger(SmsListener.class);

    @KafkaListener(id = "sms", topics = "order-events", groupId = "notification-service")
    void on(ConsumerRecord<String, String> record) {
        var header = record.headers().lastHeader("traceparent");
        log.info("sending SMS for {}, record header traceparent {}", record.key(),
                header == null ? "(none)" : new String(header.value(), StandardCharsets.UTF_8));
    }
}
