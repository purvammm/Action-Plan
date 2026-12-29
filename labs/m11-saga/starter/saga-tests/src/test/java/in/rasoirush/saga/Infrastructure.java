package in.rasoirush.saga;

import java.sql.DriverManager;

import org.testcontainers.kafka.KafkaContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Kafka and PostgreSQL. With RR_EXTERNAL_SERVICES=true (verify.sh, CI, the course sandbox) they come from
 * SPRING_KAFKA_BOOTSTRAP_SERVERS and RR_PG_PORT, with the databases orders, inventory and payments already
 * there; otherwise Testcontainers starts apache/kafka:4.4.0 and postgres:19 and creates the databases.
 */
record Infrastructure(String kafka, String pgHostPort, String user, String password, AutoCloseable stop) implements AutoCloseable {

    static Infrastructure start() throws Exception {
        if ("true".equals(System.getenv("RR_EXTERNAL_SERVICES"))) {
            String port = env("RR_PG_PORT", env("POSTGRES_PORT", "5432"));
            return new Infrastructure(env("SPRING_KAFKA_BOOTSTRAP_SERVERS", "localhost:9092"), "localhost:" + port,
                    env("SPRING_DATASOURCE_USERNAME", "rasoi"), env("SPRING_DATASOURCE_PASSWORD", "rasoi"), () -> { });
        }
        KafkaContainer kafka = new KafkaContainer("apache/kafka:4.4.0");
        PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:19").withDatabaseName("rasoi");
        kafka.start();
        postgres.start();
        try (var c = DriverManager.getConnection(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
             var st = c.createStatement()) {
            for (String db : new String[] { "orders", "inventory", "payments" }) {
                st.execute("create database " + db);
            }
        }
        return new Infrastructure(kafka.getBootstrapServers(), postgres.getHost() + ":" + postgres.getMappedPort(5432),
                postgres.getUsername(), postgres.getPassword(), () -> {
                    kafka.stop();
                    postgres.stop();
                });
    }

    String jdbcUrl(String database) {
        return "jdbc:postgresql://" + pgHostPort + "/" + database;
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
