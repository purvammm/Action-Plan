package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** One row of the operations order list: GET /orders. */
public record OrderSummary(String orderNumber, String storeCode, Order.Status status, Instant placedAt,
                           String customer, BigDecimal total, List<Line> lines) {

    /** What was bought, what was paid, and what the same SKU costs today. */
    public record Line(String sku, String name, int quantity, BigDecimal paid, BigDecimal priceNow) {

        static Line from(OrderLine line) {
            return new Line(line.getProduct().getSku(), line.getSnapshot().name(), line.getQuantity(),
                    line.lineTotal().amount(),
                    line.getProduct().getPrice().amount());          // N+1 case 3: each line's product
        }
    }

    static OrderSummary from(Order order) {
        return new OrderSummary(order.getOrderNumber(), order.getStoreCode(), order.getStatus(), order.getPlacedAt(),
                order.getCustomer().getName(),                       // N+1 case 1: the order's customer
                order.getTotal().amount(),
                order.getLines().stream().map(Line::from).toList()); // N+1 case 2: the order's lines
    }
}
