package in.rasoirush.order;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/orders")
class OrderController {

    private final OrderQueries queries;

    OrderController(OrderQueries queries) {
        this.queries = queries;
    }

    /** The signed-in customer's orders, newest first, with their lines. */
    @GetMapping
    List<OrderView> mine(@AuthenticationPrincipal Jwt jwt) {
        return queries.mine(jwt.getSubject());
    }

    @GetMapping("/{id}")
    OrderView one(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return queries.one(id, jwt.getSubject());
    }
}
