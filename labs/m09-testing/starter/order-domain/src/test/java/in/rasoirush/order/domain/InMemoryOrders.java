package in.rasoirush.order.domain;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

import in.rasoirush.order.domain.Ports.Orders;

/** A fake: a working in-memory implementation of a port the domain owns. Tests read state, not calls. */
final class InMemoryOrders implements Orders {

    private final Map<String, Order> rows = new LinkedHashMap<>();

    @Override
    public Order save(Order order) {
        rows.put(order.orderNumber(), order);
        return order;
    }

    @Override
    public Optional<Order> find(String orderNumber) {
        return Optional.ofNullable(rows.get(orderNumber));
    }

    int count() {
        return rows.size();
    }
}
