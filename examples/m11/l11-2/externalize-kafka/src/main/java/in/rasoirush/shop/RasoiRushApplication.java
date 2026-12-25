package in.rasoirush.shop;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Scans in.rasoirush, so the delivery-service stand-in (another team's consumer) runs here too
@SpringBootApplication(scanBasePackages = "in.rasoirush")
public class RasoiRushApplication {
    public static void main(String[] args) {
        SpringApplication.run(RasoiRushApplication.class, args).close();
    }
}
