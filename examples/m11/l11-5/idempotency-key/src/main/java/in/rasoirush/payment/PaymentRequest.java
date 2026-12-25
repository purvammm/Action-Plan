package in.rasoirush.payment;

import java.math.BigDecimal;

public record PaymentRequest(String orderId, String vpa, BigDecimal amount) {

    // What "the same request" means: the fields that decide what is charged
    String fingerprint() {
        return orderId + "|" + vpa + "|" + amount.setScale(2).toPlainString();
    }
}
