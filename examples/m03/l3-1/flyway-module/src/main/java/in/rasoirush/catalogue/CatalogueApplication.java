package in.rasoirush.catalogue;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.util.ClassUtils;

@SpringBootApplication
public class CatalogueApplication {

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args).close();
    }

    @Bean
    ApplicationRunner report(JdbcClient jdbc) {
        return args -> {
            boolean library = ClassUtils.isPresent("org.flywaydb.core.Flyway", null);
            boolean module = ClassUtils.isPresent(
                    "org.springframework.boot.flyway.autoconfigure.FlywayAutoConfiguration", null);
            System.out.println(">> flyway-core on the classpath: " + library
                    + ", FlywayAutoConfiguration on the classpath: " + module);
            var tables = jdbc.sql("""
                    select table_name from information_schema.tables
                    where table_schema = 'public' order by table_name""")
                    .query(String.class).list();
            System.out.println(">> tables in schema public: " + tables);
        };
    }
}
