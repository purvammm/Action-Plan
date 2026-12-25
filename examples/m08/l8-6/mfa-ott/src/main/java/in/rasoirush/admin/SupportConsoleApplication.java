package in.rasoirush.admin;

import java.util.List;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class SupportConsoleApplication {

    public static void main(String[] args) {
        SpringApplication.run(SupportConsoleApplication.class, args);
    }

    record Me(String user, List<String> authorities) {}

    record Refunds(List<String> pending, List<String> authorities) {}

    @GetMapping("/me")
    Me me(Authentication auth) {
        return new Me(auth.getName(), names(auth));
    }

    @GetMapping("/admin/refunds")
    Refunds refunds(Authentication auth) {
        return new Refunds(List.of("RR-PNQ-2027-000123"), names(auth));
    }

    private static List<String> names(Authentication auth) {
        return auth.getAuthorities().stream().map(a -> a.getAuthority()).sorted().toList();
    }
}
