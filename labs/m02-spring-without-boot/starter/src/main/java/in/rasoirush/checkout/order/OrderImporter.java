package in.rasoirush.checkout.order;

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
        // STEP 6: fix 1, move the loop of OrderService.placeAll here and call orders.place(...) for each request
        return orders.placeAll(requests);
    }
}
