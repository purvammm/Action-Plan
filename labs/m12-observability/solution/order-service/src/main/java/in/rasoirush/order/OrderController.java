package in.rasoirush.order;

import java.net.URI;

import in.rasoirush.order.OrderRepository.OrderView;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    private final CheckoutService checkout;
    private final OrderRepository orders;

    OrderController(CheckoutService checkout, OrderRepository orders) {
        this.checkout = checkout;
        this.orders = orders;
    }

    @PostMapping("/orders")
    ResponseEntity<OrderPlaced> place(@Valid @RequestBody PlaceOrder order) {
        OrderPlaced placed = checkout.place(order);
        return ResponseEntity.created(URI.create("/orders/" + placed.orderRef())).body(placed);
    }

    @GetMapping("/orders/{orderRef}")
    OrderView order(@PathVariable String orderRef) {
        return orders.find(orderRef).orElseThrow(() -> {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No order " + orderRef);
            problem.setType(URI.create("https://api.rasoirush.in/problems/unknown-order"));
            return new ErrorResponseException(HttpStatus.NOT_FOUND, problem, null);
        });
    }
}
