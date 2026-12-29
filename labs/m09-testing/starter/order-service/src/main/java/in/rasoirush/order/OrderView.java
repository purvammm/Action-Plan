package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;

import in.rasoirush.order.domain.Order;
import in.rasoirush.order.domain.OrderStatus;

/** What GET /orders/{orderNumber} and POST /orders return. */
record OrderView(String orderNumber, String customer, String storeCode, BigDecimal total, OrderStatus status,
                 Instant placedAt, Instant promisedBy) {

    static OrderView from(Order order) {
        return new OrderView(order.orderNumber(), order.customer(), order.storeCode(), order.total(), order.status(),
                order.placedAt(), order.promisedBy());
    }
}
