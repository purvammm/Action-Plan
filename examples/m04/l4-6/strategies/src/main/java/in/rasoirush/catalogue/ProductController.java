package in.rasoirush.catalogue;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** For the header, query-parameter and media-type strategies: the version is not in the path. */
@RestController
class ProductController {

    record Product(String sku, String shape) {}

    @GetMapping(path = "/products/{sku}", version = "1.0")
    Product v1(@PathVariable String sku) {
        return new Product(sku, "v1: price is a number");
    }

    @GetMapping(path = "/products/{sku}", version = "2.0")
    Product v2(@PathVariable String sku) {
        return new Product(sku, "v2: price is an object");
    }
}
