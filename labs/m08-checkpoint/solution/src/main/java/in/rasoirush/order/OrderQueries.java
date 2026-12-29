package in.rasoirush.order;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The read side of order-service: each method loads what its page shows in one read-only transaction. */
@Service
public class OrderQueries {

    private final OrderRepository orders;

    public OrderQueries(OrderRepository orders) {
        this.orders = orders;
    }

    @Transactional(readOnly = true)
    public List<OrderView> mine(String customerId) {
        return orders.findByCustomerIdOrderByPlacedAtDesc(customerId).stream().map(OrderView::from).toList();
    }

    @Transactional(readOnly = true)
    public OrderView one(Long id, String customerId) {
        return orders.findByIdAndCustomerId(id, customerId)
                .map(OrderView::from)
                .orElseThrow(() -> new OrderNotFoundException(id));
    }
}
