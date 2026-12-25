package in.rasoirush.order;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Scans in.rasoirush, so the inventory-service stand-in is part of this demo app.
@SpringBootApplication(scanBasePackages = "in.rasoirush")
public class OrderServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(OrderServiceApplication.class, args).close();
    }
}
