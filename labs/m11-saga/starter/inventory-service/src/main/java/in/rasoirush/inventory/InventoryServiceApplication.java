package in.rasoirush.inventory;

import in.rasoirush.outbox.OutboxConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.annotation.Import;

@SpringBootApplication
@Import(OutboxConfiguration.class)
public class InventoryServiceApplication {

    // Settings live in inventory-service.properties, so all three services can share one JVM in saga-tests.
    public static SpringApplicationBuilder builder() {
        return new SpringApplicationBuilder(InventoryServiceApplication.class).properties("spring.config.name=inventory-service");
    }

    public static void main(String[] args) {
        builder().run(args);
    }
}
