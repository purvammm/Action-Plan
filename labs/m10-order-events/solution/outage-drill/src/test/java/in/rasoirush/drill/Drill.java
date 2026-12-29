package in.rasoirush.drill;

import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.Set;
import java.util.concurrent.TimeUnit;

import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.admin.AdminClientConfig;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.clients.admin.OffsetSpec;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.OffsetAndMetadata;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.header.Header;
import org.apache.kafka.common.serialization.ByteArraySerializer;
import org.apache.kafka.common.serialization.StringSerializer;

/** What the drill does to Kafka and asks PostgreSQL: topics, lag, raw records, SMS rows per order. */
final class Drill implements AutoCloseable {

    private final DrillServices services;
    private final Admin admin;
    private final KafkaProducer<String, byte[]> producer;

    Drill(DrillServices services) {
        this.services = services;
        Properties config = new Properties();
        config.put(AdminClientConfig.BOOTSTRAP_SERVERS_CONFIG, services.kafka());
        this.admin = Admin.create(config);
        config.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
        config.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class.getName());
        this.producer = new KafkaProducer<>(config);
    }

    void ensureTopics() throws Exception {
        Set<String> existing = admin.listTopics().names().get(30, TimeUnit.SECONDS);
        List<NewTopic> missing = List.of("order-events", "order-events-dlt").stream().filter(t -> !existing.contains(t))
                .map(t -> new NewTopic(t, 3, (short) 1)).toList();
        if (!missing.isEmpty()) {
            admin.createTopics(missing).all().get(30, TimeUnit.SECONDS);
        }
    }

    void send(ProducerRecord<String, byte[]> record) throws Exception {
        producer.send(record).get(30, TimeUnit.SECONDS);
    }

    /** Records on order-events that the notification-service group has not committed yet. */
    long lag() {
        try {
            Map<TopicPartition, OffsetAndMetadata> committed = admin.listConsumerGroupOffsets("notification-service")
                    .partitionsToOffsetAndMetadata().get(10, TimeUnit.SECONDS);
            Map<TopicPartition, OffsetSpec> latest = new HashMap<>();
            admin.describeTopics(List.of("order-events")).allTopicNames().get(10, TimeUnit.SECONDS).get("order-events").partitions()
                    .forEach(p -> latest.put(new TopicPartition("order-events", p.partition()), OffsetSpec.latest()));
            long lag = 0;
            for (var end : admin.listOffsets(latest).all().get(10, TimeUnit.SECONDS).entrySet()) {
                OffsetAndMetadata done = committed.get(end.getKey());
                lag += end.getValue().offset() - (done == null ? 0 : done.offset());
            }
            return lag;
        } catch (Exception e) {
            return Long.MAX_VALUE;
        }
    }

    private Connection db() throws SQLException {
        return DriverManager.getConnection(services.jdbcUrl(), services.user(), services.password());
    }

    boolean smsTableExists() {
        try (Connection c = db(); var rs = c.createStatement().executeQuery("select to_regclass('sms_log') is not null")) {
            return rs.next() && rs.getBoolean(1);
        } catch (SQLException e) {
            return false;
        }
    }

    /** Removes SMS rows of an earlier run that used the same order numbers. */
    void deleteRunRows(int base) throws SQLException {
        try (Connection c = db(); var st = c.prepareStatement(
                "delete from sms_log where order_id ~ '^RR-[A-Z]{3}-2027-[0-9]{6}$' and substring(order_id from 13)::int between ? and ?")) {
            st.setInt(1, base);
            st.setInt(2, base + 999);
            st.executeUpdate();
        }
    }

    Map<String, Integer> smsCounts(List<String> orderIds) {
        Map<String, Integer> counts = new HashMap<>();
        try (Connection c = db(); var st = c.prepareStatement("select order_id, count(*) from sms_log where order_id = any(?) group by order_id")) {
            st.setArray(1, c.createArrayOf("text", orderIds.toArray()));
            try (var rs = st.executeQuery()) {
                while (rs.next()) {
                    counts.put(rs.getString(1), rs.getInt(2));
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        return counts;
    }

    long missing(List<String> orderIds) {
        Map<String, Integer> counts = smsCounts(orderIds);
        return orderIds.stream().filter(id -> !counts.containsKey(id)).count();
    }

    static boolean healthy(int port) {
        try {
            HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).connectTimeout(Duration.ofSeconds(1)).build();
            return http.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/actuator/health")).build(),
                    HttpResponse.BodyHandlers.discarding()).statusCode() == 200;
        } catch (Exception e) {
            return false;
        }
    }

    static int freePort() throws Exception {
        try (var socket = new ServerSocket(0)) {
            return socket.getLocalPort();
        }
    }

    static String header(ConsumerRecord<?, ?> record, String name) {
        Header header = record.headers().lastHeader(name);
        return header == null ? null : new String(header.value(), StandardCharsets.UTF_8);
    }

    @Override
    public void close() {
        producer.close(Duration.ofSeconds(5));
        admin.close(Duration.ofSeconds(5));
    }
}
