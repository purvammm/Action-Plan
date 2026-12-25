package in.rasoirush.payment;

import java.math.BigDecimal;
import java.util.HexFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PaymentController {

    record CaptureRequest(String orderNumber, BigDecimal amount, String upiVpa) {
    }

    record PaymentResponse(String paymentId, String orderNumber, BigDecimal amount, String status) {
    }

    private final PaySetuGateway paySetu;

    PaymentController(PaySetuGateway paySetu) {
        this.paySetu = paySetu;
    }

    @PostMapping("/payments")
    ResponseEntity<PaymentResponse> capture(@RequestHeader("Idempotency-Key") String idempotencyKey,
                                            @RequestBody CaptureRequest request) {
        String outcome = paySetu.collect(request.orderNumber(), request.amount(), request.upiVpa());
        String paymentId = "pay_" + HexFormat.of().toHexDigits(idempotencyKey.hashCode());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new PaymentResponse(paymentId, request.orderNumber(), request.amount(), outcome));
    }
}
