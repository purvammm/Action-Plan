package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** What a customer sees of an order, lines included: GET /orders and GET /orders/{id}. */
public record OrderView(Long id, String orderNumber, String storeCode, Order.Status status, BigDecimal total,
                        Instant placedAt, List<Line> lines) {

    public record Line(String sku, String name, int quantity, BigDecimal unitPrice) {
    }

    static OrderView from(Order order) {
        return new OrderView(order.getId(), order.getOrderNumber(), order.getStoreCode(), order.getStatus(),
                order.getTotal(), order.getPlacedAt(),
                order.getLines().stream()
                        .map(line -> new Line(line.getSku(), line.getName(), line.getQuantity(), line.getUnitPrice()))
                        .toList());
    }
}
