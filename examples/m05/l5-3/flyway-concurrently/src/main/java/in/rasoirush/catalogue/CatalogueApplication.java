package in.rasoirush.catalogue;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Flyway runs during start-up, before any bean that needs the DataSource is ready.
// If a migration or the validation fails, the application does not start.
@SpringBootApplication
public class CatalogueApplication {

    public static void main(String[] args) {
        SpringApplication.run(CatalogueApplication.class, args).close();
    }
}
