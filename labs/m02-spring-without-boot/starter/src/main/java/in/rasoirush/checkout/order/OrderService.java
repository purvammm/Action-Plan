package in.rasoirush.checkout.order;

import in.rasoirush.checkout.payment.PaySetuClient;
import in.rasoirush.checkout.timing.Timed;

import java.util.ArrayList;
import java.util.List;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

/** Places paid orders. It has no interface, so its proxy is a CGLIB subclass. */
@Service
public class OrderService {

    private final PaySetuClient paySetu;
    private final ApplicationEventPublisher events;

    public OrderService(PaySetuClient paySetu, ApplicationEventPublisher events) {
        this.paySetu = paySetu;
        this.events = events;
    }

    /** Collects the UPI payment through PaySetu, then announces the order. Returns the PaySetu reference. */
    @Timed
    public String place(OrderRequest request) {
        if (request.amount().signum() <= 0) {
            throw new IllegalArgumentException(request.orderId() + ": amount must be positive, was " + request.amount());
        }
        String upiRef = paySetu.collect(request.orderId(), request.amount());
        // STEP 5a: publish an OrderPlacedEvent with events.publishEvent(...)
        return upiRef;
    }

    /** Places each order on its own; one bad order does not stop the others. Returns the PaySetu references. */
    public List<String> placeAll(List<OrderRequest> requests) {
        // STEP 6: this loop calls place() on this, so the aspect never sees those calls.
        // Fix 1: move the loop into OrderImporter.importAll, then delete this method.
        List<String> upiRefs = new ArrayList<>();
        for (OrderRequest request : requests) {
            try {
                upiRefs.add(place(request));
            } catch (IllegalArgumentException rejected) {
                upiRefs.add("REJECTED " + request.orderId());
            }
        }
        return upiRefs;
    }

    /** The "Repeat order" button: the same customer and amount, under a new order ID. */
    public String repeat(OrderRequest previous, String newOrderId) {
        // STEP 7: this call on this skips the aspect. Fix 2: call place() through the proxy, with an
        // ObjectProvider<OrderService> constructor parameter and self.getObject().place(...)
        return place(new OrderRequest(newOrderId, previous.customer(), previous.amount()));
    }
}
