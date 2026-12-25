package in.rasoirush.checkout.order;

import in.rasoirush.checkout.payment.PaySetuClient;
import in.rasoirush.checkout.timing.Timed;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

/** Places paid orders. It has no interface, so its proxy is a CGLIB subclass. */
@Service
public class OrderService {

    private final PaySetuClient paySetu;
    private final ApplicationEventPublisher events;
    private final ObjectProvider<OrderService> self;   // the proxy of this bean, looked up when needed

    public OrderService(PaySetuClient paySetu, ApplicationEventPublisher events, ObjectProvider<OrderService> self) {
        this.paySetu = paySetu;
        this.events = events;
        this.self = self;
    }

    /** Collects the UPI payment through PaySetu, then announces the order. Returns the PaySetu reference. */
    @Timed
    public String place(OrderRequest request) {
        if (request.amount().signum() <= 0) {
            throw new IllegalArgumentException(request.orderId() + ": amount must be positive, was " + request.amount());
        }
        String upiRef = paySetu.collect(request.orderId(), request.amount());
        // STEP 5a: tell the rest of the application; listeners run before publishEvent returns
        events.publishEvent(new OrderPlacedEvent(request.orderId(), request.customer(), request.amount(), upiRef));
        return upiRef;
    }

    /** The "Repeat order" button: the same customer and amount, under a new order ID. */
    public String repeat(OrderRequest previous, String newOrderId) {
        // STEP 7: fix 2, call place() through the proxy; this.place(...) would skip the aspect
        return self.getObject().place(new OrderRequest(newOrderId, previous.customer(), previous.amount()));
    }
}
