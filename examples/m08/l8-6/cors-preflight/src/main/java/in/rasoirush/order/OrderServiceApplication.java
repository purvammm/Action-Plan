package in.rasoirush.order;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class OrderServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(OrderServiceApplication.class, args);
    }

    record Mine(String user, int orders) {}

    @GetMapping("/orders/mine")
    Mine mine(@AuthenticationPrincipal Jwt jwt) {
        return new Mine(jwt.getClaimAsString("preferred_username"), 2);
    }
}
