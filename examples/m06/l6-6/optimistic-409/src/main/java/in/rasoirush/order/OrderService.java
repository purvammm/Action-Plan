package in.rasoirush.order;

import in.rasoirush.order.Order.Status;
import in.rasoirush.order.OrderController.OrderView;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

interface OrderRepository extends JpaRepository<Order, Long> {
    java.util.Optional<Order> findByOrderNumber(String orderNumber);
}

@Service
class OrderService {

    // Demo only: forces two requests to overlap the way they do by chance under load.
    static final CyclicBarrier BOTH_LOADED = new CyclicBarrier(2);
    static final CountDownLatch FIRST_COMMITTED = new CountDownLatch(1);

    private final OrderRepository orders;
    OrderService(OrderRepository orders) { this.orders = orders; }

    @Transactional(readOnly = true)
    public OrderView view(String orderNumber) {
        Order o = orders.findByOrderNumber(orderNumber).orElseThrow();
        return new OrderView(o.getOrderNumber(), o.getStatus(), o.getVersion());
    }

    @Transactional
    public OrderView changeStatus(String orderNumber, Status status, long expectedVersion, boolean overlap) {
        Order order = orders.findByOrderNumber(orderNumber).orElseThrow();
        // 1. The client edited what it saw: compare its version with the current one.
        if (order.getVersion() != expectedVersion) {
            throw new ObjectOptimisticLockingFailureException(Order.class, orderNumber);
        }
        if (overlap) awaitTheOtherRequest(status);
        order.setStatus(status);
        // 2. Flush now: Hibernate runs "update ... where id=? and version=?" and fails
        //    with an optimistic-lock exception if another transaction committed first.
        orders.flush();
        return new OrderView(order.getOrderNumber(), order.getStatus(), order.getVersion());
    }

    private static void awaitTheOtherRequest(Status status) {
        try {
            BOTH_LOADED.await();                                  // both requests have read version 0
            if (status == Status.CANCELLED) FIRST_COMMITTED.await();   // let PACKED commit first
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
