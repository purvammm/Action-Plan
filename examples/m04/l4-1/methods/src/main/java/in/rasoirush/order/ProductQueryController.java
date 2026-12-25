package in.rasoirush.order;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ProductQueryController {

    record Product(String sku, String name, String category, BigDecimal price) {}
    record ProductQuery(String store, BigDecimal maxPrice, List<String> categories) {}

    private static final List<Product> BANER_SHELF = List.of(
            new Product("RR-SKU-0042", "Toned milk 500 ml", "dairy", new BigDecimal("30.00")),
            new Product("RR-SKU-0107", "Paneer 200 g", "dairy", new BigDecimal("95.00")),
            new Product("RR-SKU-0311", "Curd 400 g", "dairy", new BigDecimal("38.00")),
            new Product("RR-SKU-0518", "Whole wheat atta 5 kg", "staples", new BigDecimal("245.00")));

    // The simple form: filters in the query string.
    @GetMapping("/products")
    List<Product> list(@RequestParam String category, @RequestParam BigDecimal maxPrice) {
        return filter(new ProductQuery("PNQ-BANER", maxPrice, List.of(category)));
    }

    // QUERY (RFC 10008): safe and idempotent like GET, but the query travels in the body.
    // Framework 7.1 has no @QueryMapping shortcut, so use @RequestMapping with RequestMethod.QUERY.
    @RequestMapping(path = "/products", method = RequestMethod.QUERY, consumes = MediaType.APPLICATION_JSON_VALUE)
    List<Product> query(@RequestBody ProductQuery query) {
        return filter(query);
    }

    private List<Product> filter(ProductQuery q) {
        return BANER_SHELF.stream()
                .filter(p -> q.categories().contains(p.category()))
                .filter(p -> p.price().compareTo(q.maxPrice()) <= 0)
                .toList();
    }
}
