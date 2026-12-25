package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.List;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import in.rasoirush.catalogue.Dtos.CreateProduct;
import in.rasoirush.catalogue.Dtos.ProductView;

/** What springdoc sees when nobody documents anything. */
@RestController
@RequestMapping("/bare/products")
class BareProductController {

    @GetMapping("/{sku}")
    ProductView get(@PathVariable String sku) {
        return new ProductView(sku, "Toned milk 500 ml", new BigDecimal("30.00"));
    }

    @GetMapping("/searchByName")
    List<ProductView> search(@RequestParam String q) {
        return List.of(get("RR-SKU-0042"));
    }

    @PostMapping
    ProductView create(@Valid @RequestBody CreateProduct product) {
        return new ProductView(product.sku(), product.name(), product.price());
    }
}
