package in.rasoirush.modular.inventory;

import in.rasoirush.modular.inventory.internal.StockLedger;
import org.springframework.stereotype.Service;

// The module's API: the only inventory type other modules may use
@Service
public class InventoryService {

    private final StockLedger ledger;

    InventoryService(StockLedger ledger) {
        this.ledger = ledger;
    }

    public boolean reserve(String orderId, String store, String sku, int quantity) {
        return ledger.tryDecrement(store, sku, quantity);
    }
}
