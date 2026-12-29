package in.rasoirush.order;

import java.math.BigDecimal;

import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.service.annotation.GetExchange;
import org.springframework.web.service.annotation.HttpExchange;
import org.springframework.web.service.annotation.PostExchange;

/** order-service's view of payment-service, in the HTTP service group "payment" (lesson 10.2). */
@HttpExchange(url = "/payments", accept = "application/json", contentType = "application/json")
public interface PaymentClient {

    record ChargeRequest(String orderId, String vpa, BigDecimal amount) {}

    record Payment(String orderId, String status, String chargeId) {}    // CAPTURED, DECLINED, PENDING, UNAVAILABLE, REFUNDED

    @PostExchange
    Payment charge(@RequestBody ChargeRequest request, @RequestHeader("Idempotency-Key") String idempotencyKey);

    @PostExchange("/{orderId}/refund")
    Payment refund(@PathVariable String orderId, @RequestHeader("Idempotency-Key") String idempotencyKey);

    @GetExchange("/{orderId}")
    Payment status(@PathVariable String orderId);
}
