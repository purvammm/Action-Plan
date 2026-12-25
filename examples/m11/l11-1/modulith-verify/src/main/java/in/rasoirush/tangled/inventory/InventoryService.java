package in.rasoirush.tangled.inventory;

import in.rasoirush.tangled.inventory.internal.StockLedger;
import org.springframework.stereotype.Service;

@Service
public class InventoryService {

    private final StockLedger ledger;

    InventoryService(StockLedger ledger) {
        this.ledger = ledger;
    }

    public int available(String store, String sku) {
        return ledger.unitsFor(store, sku);
    }
}
