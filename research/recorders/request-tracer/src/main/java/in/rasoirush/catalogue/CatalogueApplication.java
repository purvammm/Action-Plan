package in.rasoirush.catalogue;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class CatalogueApplication {

    public static void main(String[] args) {
        // The scenarios run in an ApplicationRunner (Scenarios) once Tomcat listens; then the app stops.
        SpringApplication.run(CatalogueApplication.class, args).close();
    }
}
