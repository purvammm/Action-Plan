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
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    private final CheckoutService checkout;
    private final OrderRepository orders;

    OrderController(CheckoutService checkout, OrderRepository orders) {
        this.checkout = checkout;
        this.orders = orders;
    }

    /** The app sends a new Idempotency-Key per checkout and the same one when it retries. */
    @PostMapping("/orders")
    ResponseEntity<OrderPlaced> place(@RequestHeader("Idempotency-Key") String idempotencyKey,
            @Valid @RequestBody PlaceOrder order) {
        if (!idempotencyKey.matches("[A-Za-z0-9-]{8,64}")) {
            throw problem(HttpStatus.BAD_REQUEST, "bad-idempotency-key", "Idempotency-Key needs 8 to 64 letters, digits or dashes");
        }
        OrderPlaced placed = checkout.place(order, idempotencyKey);
        return ResponseEntity.created(URI.create("/orders/" + placed.orderRef())).body(placed);
    }

    @GetMapping("/orders/{orderRef}")
    OrderView order(@PathVariable String orderRef) {
        return orders.find(orderRef).orElseThrow(() -> problem(HttpStatus.NOT_FOUND, "unknown-order", "No order " + orderRef));
    }

    private static ErrorResponseException problem(HttpStatus status, String type, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create("https://api.rasoirush.in/problems/" + type));
        return new ErrorResponseException(status, problem, null);
    }
}
