package in.rasoirush.payment;

import in.rasoirush.payment.Payments.Charged;
import in.rasoirush.payment.Payments.Payment;
import in.rasoirush.payment.Payments.PaymentRequest;
import java.net.URI;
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
class PaymentController {

    private final Payments payments;

    PaymentController(Payments payments) {
        this.payments = payments;
    }

    // 201 captured, 202 PaySetu has not answered yet, 402 declined; a replay adds Idempotent-Replayed.
    @PostMapping("/payments")
    ResponseEntity<?> pay(@RequestHeader("Idempotency-Key") String key, @RequestBody PaymentRequest request) {
        if (request.orderId() == null || request.vpa() == null || request.amount() == null || request.amount().signum() <= 0) {
            throw new ErrorResponseException(HttpStatus.BAD_REQUEST,
                    ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "orderId, vpa and a positive amount are required"), null);
        }
        Charged charged = payments.charge(key, request);
        Payment payment = charged.payment();
        ResponseEntity.BodyBuilder response = switch (payment.status()) {
            case "CAPTURED" -> ResponseEntity.status(charged.replayed() ? HttpStatus.OK : HttpStatus.CREATED);
            case "PENDING" -> ResponseEntity.status(HttpStatus.ACCEPTED);
            default -> ResponseEntity.status(HttpStatus.PAYMENT_REQUIRED);
        };
        if (charged.replayed()) {
            response.header("Idempotent-Replayed", "true");
        }
        if (payment.status().equals("DECLINED") || payment.status().equals("REFUNDED")) {
            ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.PAYMENT_REQUIRED,
                    "PaySetu did not capture the payment for " + payment.orderId() + " (" + payment.status() + ")");
            problem.setType(URI.create("https://api.rasoirush.in/problems/payment-declined"));
            problem.setProperty("paymentStatus", payment.status());
            return response.body(problem);
        }
        return response.body(payment);
    }

    @GetMapping("/payments/{orderId}")
    Payment payment(@PathVariable String orderId) {
        return payments.payment(orderId).orElseThrow(() -> new ErrorResponseException(HttpStatus.NOT_FOUND,
                ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No payment for " + orderId), null));
    }

    @PostMapping("/payments/{orderId}/refund")
    Payment refund(@PathVariable String orderId) {
        return payments.refund(orderId);
    }
}
