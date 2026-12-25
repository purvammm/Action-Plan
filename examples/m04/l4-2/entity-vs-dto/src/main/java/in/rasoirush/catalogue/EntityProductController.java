package in.rasoirush.catalogue;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The anti-pattern: the entity is the API, in both directions. */
@RestController
@RequestMapping("/entity/products")
class EntityProductController {

    private final ProductStore store;

    EntityProductController(ProductStore store) {
        this.store = store;
    }

    @GetMapping("/{sku}")
    ProductEntity get(@PathVariable String sku) {
        return store.find(sku);                       // every getter becomes a JSON field
    }

    @PatchMapping("/{sku}")
    ProductEntity rename(@PathVariable String sku, @RequestBody ProductEntity changes) {
        ProductEntity row = store.find(sku);
        row.setName(changes.getName());
        if (changes.getPricePaise() != 0) {           // "copy whatever the client sent"
            row.setPricePaise(changes.getPricePaise());
        }
        return row;
    }
}
