package in.rasoirush.order;

import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The write side: packers and support agents change an order's status. */
@Service
public class OrderService {

    public record StatusView(String orderNumber, Order.Status status, long version) {
    }

    private final OrderRepository orders;

    public OrderService(OrderRepository orders) {
        this.orders = orders;
    }

    /**
     * Applies a status change that the client made to the version it read. Two checks guard against
     * lost updates: the explicit comparison catches a client that read the order before someone else
     * changed it; Hibernate's "where version = ?" catches two requests that overlap in time.
     */
    @Transactional
    public StatusView changeStatus(String orderNumber, Order.Status status, long expectedVersion) {
        Order order = orders.findByOrderNumber(orderNumber).orElseThrow(() -> new OrderNotFoundException(orderNumber));
        if (order.getVersion() != expectedVersion) {
            throw new ObjectOptimisticLockingFailureException(Order.class, orderNumber);
        }
        order.changeStatus(status);
        orders.flush();   // sends the UPDATE now, inside this method, so a conflict surfaces here
        return new StatusView(order.getOrderNumber(), order.getStatus(), order.getVersion());
    }
}
