package in.rasoirush.order;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.stereotype.Component;

// The usual fix: the caller lives in another bean, so every call goes through OrderService's proxy.
@Component
public class CheckoutFacade {

    private final OrderService orders;   // the proxy, not the target

    public CheckoutFacade(OrderService orders) { this.orders = orders; }

    public void importAll(List<String> orderIds, List<Integer> units) {
        for (int i = 0; i < orderIds.size(); i++) {
            try {
                orders.place(orderIds.get(i), units.get(i));
            } catch (IllegalStateException e) {
                System.out.println("   failed: " + e.getMessage());
            }
        }
    }

    public BigDecimal basketTotal(String sku, int units) {
        return orders.price(sku).multiply(BigDecimal.valueOf(units));
    }

    public String confirm(String customer) {
        return orders.sendSms(customer).join();
    }
}
