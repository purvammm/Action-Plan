package in.rasoirush.cycles;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;

// Constructor injection in both directions: neither object can be built first.
class OrderService {
    private final InventoryService inventory;
    OrderService(InventoryService inventory) { this.inventory = inventory; }
}

class InventoryService {
    private final OrderService orders;
    InventoryService(OrderService orders) { this.orders = orders; }
    String ordersType() { return orders.getClass().getSimpleName(); }
}

class LazyInventoryService extends InventoryService {
    LazyInventoryService(@Lazy OrderService orders) { super(orders); }   // gets a lazy-resolution proxy
}

// Field injection in both directions: an early reference breaks the cycle.
class OrderDesk {
    @Autowired StockDesk stock;
}

class StockDesk {
    @Autowired OrderDesk orders;
}
