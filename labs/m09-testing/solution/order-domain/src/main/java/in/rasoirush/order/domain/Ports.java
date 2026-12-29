package in.rasoirush.order.domain;

import java.util.List;
import java.util.Optional;

import in.rasoirush.order.domain.Checkout.CartLine;
import in.rasoirush.order.domain.Checkout.CollectOutcome;
import in.rasoirush.order.domain.Checkout.PaymentRequest;

/** The ports the domain owns; order-service's adapters implement them (lesson 9.1: mock roles, not types). */
public final class Ports {

    private Ports() {
    }

    /** inventory-service's reservation API. */
    public interface StockClient {
        boolean reserve(String orderNumber, String storeCode, List<CartLine> lines);

        void release(String orderNumber, String storeCode);
    }

    /** PaySetu's UPI collect. */
    public interface PaymentGateway {
        CollectOutcome collect(PaymentRequest request);
    }

    public interface Orders {
        Order save(Order order);

        Optional<Order> find(String orderNumber);
    }

    public interface OrderNumbers {
        String next(String storeCode);
    }
}
