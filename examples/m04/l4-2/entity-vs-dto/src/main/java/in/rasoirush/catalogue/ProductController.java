package in.rasoirush.catalogue;

import java.math.BigDecimal;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The fix: records designed for the API, one per direction. */
@RestController
@RequestMapping("/products")
class ProductController {

    record ProductView(String sku, String name, BigDecimal price) {
        static ProductView of(ProductEntity e) {
            return new ProductView(e.getSku(), e.getName(), BigDecimal.valueOf(e.getPricePaise(), 2));
        }
    }

    record RenameProduct(String name) {}

    private final ProductStore store;

    ProductController(ProductStore store) {
        this.store = store;
    }

    @GetMapping("/{sku}")
    ProductView get(@PathVariable String sku) {
        return ProductView.of(store.find(sku));
    }

    @PatchMapping("/{sku}")
    ProductView rename(@PathVariable String sku, @RequestBody RenameProduct change) {
        ProductEntity row = store.find(sku);
        row.setName(change.name());                   // the only field this operation can change
        return ProductView.of(row);
    }
}
