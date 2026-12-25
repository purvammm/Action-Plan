package in.rasoirush.modular.order;

import in.rasoirush.modular.catalogue.CatalogueService;
import in.rasoirush.modular.inventory.InventoryService;
import java.math.BigDecimal;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

@Service
public class OrderService {

    private final CatalogueService catalogue;
    private final InventoryService inventory;     // the API, not inventory.internal
    private final ApplicationEventPublisher events;

    OrderService(CatalogueService catalogue, InventoryService inventory, ApplicationEventPublisher events) {
        this.catalogue = catalogue;
        this.inventory = inventory;
        this.events = events;
    }

    public void place(String orderId, String store, String sku, int quantity) {
        if (!inventory.reserve(orderId, store, sku, quantity)) {
            throw new IllegalStateException("out of stock: " + sku);
        }
        BigDecimal total = catalogue.priceOf(sku).multiply(BigDecimal.valueOf(quantity));
        events.publishEvent(new OrderPlaced(orderId, store, sku, quantity, total));  // no call to payment
    }

    public void markPaid(String orderId) {
    }
}
