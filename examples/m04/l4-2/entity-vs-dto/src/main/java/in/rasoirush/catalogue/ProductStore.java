package in.rasoirush.catalogue;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

@Component
class ProductStore {

    private final Map<String, ProductEntity> rows = new ConcurrentHashMap<>();

    ProductStore() {
        ProductEntity milk = new ProductEntity();
        milk.setId(42L);
        milk.setSku("RR-SKU-0042");
        milk.setName("Toned milk 500 ml");
        milk.setPricePaise(3000);
        milk.setCostPricePaise(2410);
        milk.setSupplierCode("SUP-PNQ-DAIRY-07");
        milk.setInternalNotes("margin under review");
        milk.setActive(true);
        rows.put(milk.getSku(), milk);
    }

    ProductEntity find(String sku) {
        return rows.get(sku);
    }
}
