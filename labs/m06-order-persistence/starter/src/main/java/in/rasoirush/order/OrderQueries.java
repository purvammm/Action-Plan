package in.rasoirush.order;

import java.util.List;

import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The read side: each method loads what its page shows, inside one read-only transaction. */
@Service
public class OrderQueries {

    private final OrderRepository orders;

    public OrderQueries(OrderRepository orders) {
        this.orders = orders;
    }

    @Transactional(readOnly = true)
    public List<OrderSummary> latest(int limit) {
        return orders.findLatest(Limit.of(limit)).stream().map(OrderSummary::from).toList();
    }

    @Transactional(readOnly = true)
    public OrderDetail detail(String orderNumber) {
        return orders.findDetailByOrderNumber(orderNumber)
                .map(OrderDetail::from)
                .orElseThrow(() -> new OrderNotFoundException(orderNumber));
    }
}
