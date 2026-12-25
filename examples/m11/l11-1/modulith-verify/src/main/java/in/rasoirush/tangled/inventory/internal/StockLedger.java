package in.rasoirush.tangled.inventory.internal;

import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

// public only because InventoryService, one package up, needs it
@Component
public class StockLedger {

    private final ConcurrentHashMap<String, Integer> units = new ConcurrentHashMap<>();

    public int unitsFor(String store, String sku) {
        return units.getOrDefault(store + "/" + sku, 42);
    }

    public void decrement(String store, String sku, int quantity) {
        units.merge(store + "/" + sku, 42 - quantity, (old, ignored) -> old - quantity);
    }
}
