package in.rasoirush.order;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    public record OrderView(String orderNumber, List<String> lines) {
        static OrderView of(Order o) {
            return new OrderView(o.getOrderNumber(),
                    o.getLines().stream().map(l -> l.getSku() + " x " + l.getQuantity()).toList());
        }
    }

    private final OrderRepository orders;

    OrderService(OrderRepository orders) { this.orders = orders; }

    /** Returns the entity: whoever touches its lazy lines later needs an open session. */
    @Transactional(readOnly = true)
    public Order find(String orderNumber) {
        return orders.findByOrderNumber(orderNumber).orElseThrow();
    }

    /** Builds the response inside the transaction, from one fetch-join query. */
    @Transactional(readOnly = true)
    public OrderView view(String orderNumber) {
        return OrderView.of(orders.findWithLines(orderNumber).orElseThrow());
    }

    @Transactional
    public void place(String orderNumber) {
        Order o = new Order(orderNumber);
        o.addLine("RR-SKU-0042", 3);
        o.addLine("RR-SKU-0107", 1);
        orders.save(o);
    }
}
