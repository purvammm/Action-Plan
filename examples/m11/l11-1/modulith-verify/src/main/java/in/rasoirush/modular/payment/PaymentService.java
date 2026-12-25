package in.rasoirush.modular.payment;

import in.rasoirush.modular.order.OrderPlaced;
import in.rasoirush.modular.order.OrderService;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;

@Service
public class PaymentService {

    private final OrderService orders;            // payment -> order only; order no longer knows payment

    PaymentService(OrderService orders) {
        this.orders = orders;
    }

    @EventListener                                // synchronous here; lesson 11.2 makes it durable
    void on(OrderPlaced event) {
        orders.markPaid(event.orderId());
    }
}
