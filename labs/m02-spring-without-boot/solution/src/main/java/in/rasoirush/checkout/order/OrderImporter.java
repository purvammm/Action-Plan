package in.rasoirush.checkout.order;

import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;

/** The nightly import of office pantry orders. Another bean, so every place() call crosses the proxy. */
@Component
public class OrderImporter {

    private final OrderService orders;   // the proxy, not the target

    public OrderImporter(OrderService orders) {
        this.orders = orders;
    }

    /** Places each order on its own; one bad order does not stop the others. Returns the PaySetu references. */
    public List<String> importAll(List<OrderRequest> requests) {
        // STEP 6: fix 1, the loop lives in another bean and calls orders.place(...) through the proxy
        List<String> upiRefs = new ArrayList<>();
        for (OrderRequest request : requests) {
            try {
                upiRefs.add(orders.place(request));
            } catch (IllegalArgumentException rejected) {
                upiRefs.add("REJECTED " + request.orderId());
            }
        }
        return upiRefs;
    }
}
