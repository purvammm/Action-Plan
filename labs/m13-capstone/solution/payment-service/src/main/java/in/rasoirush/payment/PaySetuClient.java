package in.rasoirush.payment;

import java.math.BigDecimal;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.service.annotation.HttpExchange;
import org.springframework.web.service.annotation.PostExchange;

// PaySetu's UPI sandbox. Base URL and timeouts: spring.http.serviceclient.paysetu.* properties.
@HttpExchange(url = "/paysetu/v1", accept = "application/json", contentType = "application/json")
public interface PaySetuClient {

    record ChargeRequest(String orderId, String vpa, BigDecimal amount) {}
    record Charge(String chargeId, String orderId, String status) {}
    record RefundRequest(String chargeId, BigDecimal amount) {}
    record Refund(String refundId, String chargeId, String status) {}

    @PostExchange("/charges")
    Charge charge(@RequestHeader("Idempotency-Key") String key, @RequestBody ChargeRequest request);

    @PostExchange("/refunds")
    Refund refund(@RequestHeader("Idempotency-Key") String key, @RequestBody RefundRequest request);
}
