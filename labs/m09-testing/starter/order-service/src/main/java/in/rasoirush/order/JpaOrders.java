package in.rasoirush.order;

import java.util.Optional;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import in.rasoirush.order.domain.Order;
import in.rasoirush.order.domain.Ports.Orders;

/** The domain's Orders port on Spring Data JPA and PostgreSQL. */
@Component
class JpaOrders implements Orders {

    private final OrderJpaRepository rows;

    JpaOrders(OrderJpaRepository rows) {
        this.rows = rows;
    }

    @Override
    @Transactional
    public Order save(Order order) {
        return rows.save(new OrderEntity(order)).toOrder();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Order> find(String orderNumber) {
        return rows.findById(orderNumber).map(OrderEntity::toOrder);
    }
}
