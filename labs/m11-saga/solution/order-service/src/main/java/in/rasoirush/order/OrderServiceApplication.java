package in.rasoirush.order;

import in.rasoirush.outbox.OutboxConfiguration;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.annotation.Import;
import org.springframework.web.service.registry.ImportHttpServices;

@SpringBootApplication
@Import(OutboxConfiguration.class)
@ImportHttpServices(group = "payment", types = PaymentClient.class)
public class OrderServiceApplication {

    // Settings live in order-service.properties, so all three services can share one JVM in saga-tests.
    public static SpringApplicationBuilder builder() {
        return new SpringApplicationBuilder(OrderServiceApplication.class).properties("spring.config.name=order-service");
    }

    public static void main(String[] args) {
        builder().run(args);
    }
}
