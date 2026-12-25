package in.rasoirush.order;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@SpringBootApplication
@RestController
public class OrderServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(OrderServiceApplication.class, args);
    }

    record OrderView(String orderNumber, String readBy) {}

    @GetMapping("/orders/{orderNumber}")
    OrderView order(@PathVariable String orderNumber, @AuthenticationPrincipal UserDetails me) {
        return new OrderView(orderNumber, me.getUsername());
    }
}
