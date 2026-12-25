package in.rasoirush.tangled.catalogue;

import in.rasoirush.tangled.inventory.InventoryService;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;

@Service
public class CatalogueService {

    private final InventoryService inventory;

    CatalogueService(InventoryService inventory) {
        this.inventory = inventory;
    }

    public BigDecimal priceOf(String sku) {
        return new BigDecimal("30.00");
    }

    // "Show only what is in stock" crept in during launch week
    public boolean listable(String store, String sku) {
        return inventory.available(store, sku) > 0;
    }
}
