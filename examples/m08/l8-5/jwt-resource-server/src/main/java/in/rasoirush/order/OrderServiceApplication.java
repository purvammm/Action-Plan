package in.rasoirush.order;

import java.util.List;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class OrderServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(OrderServiceApplication.class, args);
    }

    record Mine(String user, List<String> authorities) {}

    @GetMapping("/orders/mine")
    Mine mine(@AuthenticationPrincipal Jwt jwt, JwtAuthenticationToken auth) {
        return new Mine(jwt.getClaimAsString("preferred_username"),
                auth.getAuthorities().stream().map(a -> a.getAuthority()).sorted().toList());
    }
}
