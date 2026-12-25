package in.rasoirush.order;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Scans in.rasoirush: inventory and payment stand-ins run in this demo app, with their own tables
@SpringBootApplication(scanBasePackages = "in.rasoirush")
public class OrderServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(OrderServiceApplication.class, args).close();
    }
}
