package in.rasoirush.payment;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Scans in.rasoirush: the order-service client and the PaySetu stand-in run in this demo app
@SpringBootApplication(scanBasePackages = "in.rasoirush")
public class PaymentServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(PaymentServiceApplication.class, args).close();
    }
}
