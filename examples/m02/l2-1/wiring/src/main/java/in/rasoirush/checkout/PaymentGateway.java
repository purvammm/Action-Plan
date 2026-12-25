package in.rasoirush.checkout;

import java.math.BigDecimal;

import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

public interface PaymentGateway {

    String label();

    default String charge(String orderId, BigDecimal amount) {
        return label() + " charged ₹" + amount + " for " + orderId;
    }
}

@Component          // bean name "paySetuGateway"
@Order(1)
class PaySetuGateway implements PaymentGateway {
    public String label() { return "PaySetu UPI"; }
}

@Component          // bean name "cashOnDeliveryGateway"
@Order(2)
class CashOnDeliveryGateway implements PaymentGateway {
    public String label() { return "Cash on delivery"; }
}
