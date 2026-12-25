package in.rasoirush.payment;

import java.math.BigDecimal;
import org.springframework.stereotype.Component;

// The port to PaySetu, the UPI provider. The real adapter (signed requests, callbacks) is out of scope here.
@Component
public class PaySetuGateway {

    public String collect(String orderNumber, BigDecimal amount, String upiVpa) {
        throw new UnsupportedOperationException("calls the PaySetu sandbox");
    }
}
