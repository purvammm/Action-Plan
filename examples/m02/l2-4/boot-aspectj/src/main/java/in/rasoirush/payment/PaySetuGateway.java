package in.rasoirush.payment;

import java.math.BigDecimal;

import org.springframework.stereotype.Component;

@Component
class PaySetuGateway implements PaymentGateway {
    @Audited
    public String charge(String orderId, BigDecimal amount) { return "PaySetu charged ₹" + amount + " for " + orderId; }
}
