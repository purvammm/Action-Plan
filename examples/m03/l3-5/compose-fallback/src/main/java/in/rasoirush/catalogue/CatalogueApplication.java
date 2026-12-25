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
    ApplicationRunner whereIsTheDatabase(JdbcClient jdbc) {
        return args -> {
            boolean compose = ClassUtils.isPresent(
                    "org.springframework.boot.docker.compose.lifecycle.DockerComposeLifecycleManager", null);
            String version = jdbc.sql("select current_setting('server_version')").query(String.class).single();
            System.out.println(">> Docker Compose support on the classpath: " + compose
                    + "; connected to PostgreSQL " + version);
        };
    }
}
