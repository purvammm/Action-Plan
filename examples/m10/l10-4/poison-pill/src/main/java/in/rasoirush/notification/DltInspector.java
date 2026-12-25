package in.rasoirush.notification;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.stereotype.Component;

// What an operator sees in the dead-letter topic
@Component
class DltInspector {

    final List<String> dead = new CopyOnWriteArrayList<>();

    @KafkaListener(id = "dlt", topics = "order-events-dlt", groupId = "dlt-inspector",
            properties = "value.deserializer=org.apache.kafka.common.serialization.StringDeserializer")
    void inspect(ConsumerRecord<String, String> record) {
        long originalOffset = ByteBuffer.wrap(record.headers().lastHeader(KafkaHeaders.DLT_ORIGINAL_OFFSET).value()).getLong();
        dead.add(String.format("dlt offset %d  key %s  from order-events offset %d%n    %s: %s, cause: %s%n    value: %s",
                record.offset(), record.key(), originalOffset, KafkaHeaders.DLT_EXCEPTION_FQCN,
                header(record, KafkaHeaders.DLT_EXCEPTION_FQCN), header(record, KafkaHeaders.DLT_EXCEPTION_CAUSE_FQCN),
                record.value()));
    }

    private static String header(ConsumerRecord<?, ?> record, String name) {
        var header = record.headers().lastHeader(name);
        if (header == null) {
            return "-";
        }
        String fqcn = new String(header.value(), StandardCharsets.UTF_8);
        return fqcn.substring(fqcn.lastIndexOf('.') + 1);        // simple class name
    }
}
