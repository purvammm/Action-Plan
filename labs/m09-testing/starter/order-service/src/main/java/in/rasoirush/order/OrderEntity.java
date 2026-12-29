package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import in.rasoirush.order.domain.Order;
import in.rasoirush.order.domain.OrderStatus;

/** The orders table. The domain never sees this class: JpaOrders converts. */
@Entity
@Table(name = "orders")
class OrderEntity {

    @Id
    @Column(name = "order_number", length = 20)
    private String orderNumber;

    @Column(nullable = false)
    private String customer;

    @Column(name = "store_code", nullable = false)
    private String storeCode;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private OrderStatus status;

    @Column(name = "placed_at", nullable = false)
    private Instant placedAt;

    @Column(name = "promised_by", nullable = false)
    private Instant promisedBy;

    protected OrderEntity() {
    }

    OrderEntity(Order order) {
        orderNumber = order.orderNumber();
        customer = order.customer();
        storeCode = order.storeCode();
        total = order.total();
        status = order.status();
        placedAt = order.placedAt();
        promisedBy = order.promisedBy();
    }

    Order toOrder() {
        return new Order(orderNumber, customer, storeCode, total, status, placedAt, promisedBy);
    }
}
