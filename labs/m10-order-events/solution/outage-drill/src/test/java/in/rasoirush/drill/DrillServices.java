package in.rasoirush.drill;

import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Where Kafka and PostgreSQL are. With RR_EXTERNAL_SERVICES=true (verify.sh, CI, the course sandbox)
 * they come from SPRING_KAFKA_BOOTSTRAP_SERVERS and SPRING_DATASOURCE_URL; otherwise the drill starts
 * apache/kafka:4.4.0 and postgres:19 with Testcontainers.
 */
record DrillServices(String kafka, String jdbcUrl, String user, String password, AutoCloseable stop) implements AutoCloseable {

    static DrillServices start() {
        if ("true".equals(System.getenv("RR_EXTERNAL_SERVICES"))) {
            return new DrillServices(env("SPRING_KAFKA_BOOTSTRAP_SERVERS", "localhost:9092"),
                    env("SPRING_DATASOURCE_URL", "jdbc:postgresql://localhost:5432/rasoi"),
                    env("SPRING_DATASOURCE_USERNAME", "rasoi"), env("SPRING_DATASOURCE_PASSWORD", "rasoi"), () -> { });
        }
        KafkaContainer kafka = new KafkaContainer("apache/kafka:4.4.0");
        PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:19").withDatabaseName("rasoi");
        kafka.start();
        postgres.start();
        return new DrillServices(kafka.getBootstrapServers(), postgres.getJdbcUrl(), postgres.getUsername(),
                postgres.getPassword(), () -> {
                    kafka.stop();
                    postgres.stop();
                });
    }

    private static String env(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value;
    }

    @Override
    public void close() throws Exception {
        stop.close();
    }
}
