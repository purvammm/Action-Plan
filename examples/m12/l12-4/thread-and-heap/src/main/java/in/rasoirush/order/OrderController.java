package in.rasoirush.order;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    private final PaySetuTokens tokens;
    private final TrackingLog tracking;

    OrderController(PaySetuTokens tokens, TrackingLog tracking) {
        this.tokens = tokens;
        this.tracking = tracking;
    }

    @GetMapping("/payments/{orderId}/status")
    String paymentStatus(@PathVariable String orderId) {
        String token = tokens.token();                    // then GET /v1/payments/{id} at PaySetu
        return orderId + " is PAID (token " + token.substring(0, 8) + ")";
    }

    @GetMapping("/orders/{orderId}/track")
    String track(@PathVariable String orderId) {
        tracking.record(orderId, "OUT_FOR_DELIVERY");
        return orderId + " is out for delivery";
    }
}
