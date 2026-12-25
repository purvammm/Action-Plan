package in.rasoirush.catalogue;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** For the path strategy: the mapping must contain the segment the resolver reads (index 1). */
@RestController
@RequestMapping("/api/{version}/products")
class PathVersionedController {

    record Product(String sku, String shape) {}

    @GetMapping(path = "/{sku}", version = "1.0")
    Product v1(@PathVariable String sku) {
        return new Product(sku, "v1 via the path");
    }

    @GetMapping(path = "/{sku}", version = "2.0")
    Product v2(@PathVariable String sku) {
        return new Product(sku, "v2 via the path");
    }
}
