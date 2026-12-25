package in.rasoirush.modular.inventory.internal;

import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

// Still public (InventoryService needs it), but internal: verify() rejects outside references
@Component
public class StockLedger {

    private final ConcurrentHashMap<String, Integer> units = new ConcurrentHashMap<>();

    public boolean tryDecrement(String store, String sku, int quantity) {
        int[] left = {0};
        units.compute(store + "/" + sku, (key, old) -> {
            int now = old == null ? 42 : old;
            left[0] = now >= quantity ? now - quantity : -1;
            return now >= quantity ? now - quantity : now;
        });
        return left[0] >= 0;
    }
}
