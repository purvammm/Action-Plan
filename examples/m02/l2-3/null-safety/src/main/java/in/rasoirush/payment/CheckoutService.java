package in.rasoirush.payment;

import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;

@Service
public class CheckoutService {

    private final @Nullable LoyaltyClient loyalty;

    // @Nullable makes the dependency optional: with no LoyaltyClient bean, Spring passes null.
    public CheckoutService(@Nullable LoyaltyClient loyalty) {
        this.loyalty = loyalty;
    }

    public String points(String orderId) {
        return loyalty.award(orderId);                      // bug: loyalty may be null
    }

    public String pointsOrNone(String orderId) {
        return loyalty == null ? "no points (no LoyaltyClient bean)" : loyalty.award(orderId);
    }
}
