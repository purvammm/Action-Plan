package in.rasoirush.checkout;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

@Service
public class CheckoutService {

    private final PaymentGateway gateway;
    private final List<PaymentGateway> options;
    private final ObjectProvider<LoyaltyClient> loyalty;

    // One constructor, so no @Autowired is needed. Each parameter is resolved by type.
    public CheckoutService(PaymentGateway paySetuGateway,           // 2 candidates: the name decides
                           List<PaymentGateway> allGateways,        // every candidate, in @Order
                           ObjectProvider<LoyaltyClient> loyalty) { // optional, looked up on use
        this.gateway = paySetuGateway;
        this.options = allGateways;
        this.loyalty = loyalty;
    }

    public String place(String orderId, BigDecimal amount) {
        String receipt = gateway.charge(orderId, amount);
        LoyaltyClient client = loyalty.getIfAvailable();
        return client == null ? receipt + " (no LoyaltyClient bean, no points)" : receipt + ", " + client.award(orderId);
    }

    public String gatewayLabel() { return gateway.label(); }

    public List<String> options() { return options.stream().map(PaymentGateway::label).toList(); }
}
