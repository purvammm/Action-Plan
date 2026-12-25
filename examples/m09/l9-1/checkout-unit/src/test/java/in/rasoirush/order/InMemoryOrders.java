package in.rasoirush.order;

import in.rasoirush.order.Checkout.Order;
import in.rasoirush.order.Checkout.OrderRepository;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

// A fake: a working in-memory implementation of a port the service owns. Tests read state, not calls.
final class InMemoryOrders implements OrderRepository {

    private final Map<String, Order> rows = new LinkedHashMap<>();

    @Override
    public Order save(Order order) {
        rows.put(order.orderId(), order);
        return order;
    }

    Optional<Order> find(String orderId) {
        return Optional.ofNullable(rows.get(orderId));
    }

    int count() {
        return rows.size();
    }
}
