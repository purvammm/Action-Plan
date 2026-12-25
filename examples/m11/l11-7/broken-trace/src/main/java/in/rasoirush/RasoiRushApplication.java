package in.rasoirush;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// One demo jar, three tiny services: --rr.service=order|inventory|notification picks one
@SpringBootApplication
public class RasoiRushApplication {
    public static void main(String[] args) {
        SpringApplication.run(RasoiRushApplication.class, args);
    }
}
