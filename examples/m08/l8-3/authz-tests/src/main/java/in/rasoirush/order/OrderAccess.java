package in.rasoirush.order;

import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

// A bean that @PreAuthorize expressions call by name: @orderAccess.isOwner(...)
@Component("orderAccess")
class OrderAccess {

    private final OrderRepository orders;

    OrderAccess(OrderRepository orders) {
        this.orders = orders;
    }

    public boolean isOwner(String orderNumber, Authentication auth) {
        return orders.ownerOf(orderNumber).map(auth.getName()::equals).orElse(false);
    }
}
