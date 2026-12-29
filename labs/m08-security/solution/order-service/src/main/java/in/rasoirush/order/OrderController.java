package in.rasoirush.order;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/orders")
class OrderController {

    /** The only field a customer may change: no status, no total (lesson 8.1, BOPLA). */
    record DeliveryNote(@NotBlank @Size(max = 200) String note) {
    }

    private final OrderRepository orders;

    OrderController(OrderRepository orders) {
        this.orders = orders;
    }

    @GetMapping("/mine")
    List<OrderView> mine(@AuthenticationPrincipal Jwt jwt) {
        return orders.findByCustomer(jwt.getSubject());
    }

    // STEP 4: the owner comes from the verified token, never from the request.
    @GetMapping("/{orderNumber}")
    OrderView one(@PathVariable String orderNumber, @AuthenticationPrincipal Jwt jwt) {
        return orders.findByOrderNumberAndCustomer(orderNumber, jwt.getSubject())
                .orElseThrow(() -> new OrderNotFoundException(orderNumber));
    }

    @PatchMapping("/{orderNumber}/delivery-note")
    OrderView changeDeliveryNote(@PathVariable String orderNumber, @Valid @RequestBody DeliveryNote change,
                                 @AuthenticationPrincipal Jwt jwt) {
        if (!orders.updateDeliveryNote(orderNumber, jwt.getSubject(), change.note())) {
            throw new OrderNotFoundException(orderNumber);
        }
        return one(orderNumber, jwt);
    }
}
