package in.rasoirush.tangled.payment;

import in.rasoirush.tangled.order.OrderService;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Service;

@Service
public class PaymentService {

    private final OrderService orders;          // payment -> order: a cycle

    PaymentService(@Lazy OrderService orders) {
        this.orders = orders;
    }

    public void charge(String orderId) {
        orders.markPaid(orderId);
    }
}
