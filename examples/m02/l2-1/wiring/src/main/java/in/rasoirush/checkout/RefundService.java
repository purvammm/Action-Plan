package in.rasoirush.checkout;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

@Service
public class RefundService {

    private final PaymentGateway gateway;

    // Refunds must go back through PaySetu, whatever the default gateway is.
    public RefundService(@Qualifier("paySetuGateway") PaymentGateway gateway) {
        this.gateway = gateway;
    }

    public String gatewayLabel() { return gateway.label(); }
}
