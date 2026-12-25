package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/** One order with where it goes: GET /orders/{orderNumber}. */
public record OrderDetail(String orderNumber, String storeCode, Order.Status status, long version, Instant placedAt,
                          String customer, DeliverTo deliverTo, BigDecimal total, List<OrderSummary.Line> lines) {

    public record DeliverTo(String label, String line1, String locality, String city, String pinCode) {
    }

    static OrderDetail from(Order order) {
        Address address = order.getDeliveryAddress();
        return new OrderDetail(order.getOrderNumber(), order.getStoreCode(), order.getStatus(), order.getVersion(),
                order.getPlacedAt(), order.getCustomer().getName(),
                new DeliverTo(address.getLabel(), address.getLine1(), address.getLocality(), address.getCity(),
                        address.getPinCode()),
                order.getTotal().amount(),
                order.getLines().stream().map(OrderSummary.Line::from).toList());
    }
}
