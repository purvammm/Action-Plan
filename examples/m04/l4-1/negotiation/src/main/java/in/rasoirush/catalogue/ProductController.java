package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.server.ResponseStatusException;

@RestController
class ProductController {

    record Product(String sku, String name, BigDecimal price, Instant updatedAt) {}
    record PriceChange(BigDecimal price) {}

    private final Map<String, Product> products = new ConcurrentHashMap<>(Map.of(
            "RR-SKU-0042", new Product("RR-SKU-0042", "Toned milk 500 ml", new BigDecimal("30.00"),
                    Instant.parse("2027-01-04T05:30:00Z"))));

    @GetMapping("/products/{sku}")
    ResponseEntity<Product> get(@PathVariable String sku, WebRequest request) {
        Product product = find(sku);
        // Answers 304 Not Modified when If-Modified-Since is not older than updatedAt.
        if (request.checkNotModified(product.updatedAt().toEpochMilli())) {
            return null;
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic())
                .lastModified(product.updatedAt())
                .body(product);
    }

    // Same URI, two representations: the Accept header picks the method through "produces".
    @GetMapping(path = "/stores/PNQ-BANER/price-list", produces = MediaType.APPLICATION_JSON_VALUE)
    Map<String, BigDecimal> priceListJson() {
        return Map.of("RR-SKU-0042", find("RR-SKU-0042").price());
    }

    @GetMapping(path = "/stores/PNQ-BANER/price-list", produces = "text/csv")
    String priceListCsv() {
        return "sku,price\nRR-SKU-0042," + find("RR-SKU-0042").price() + "\n";
    }

    @PutMapping(path = "/products/{sku}/price", consumes = MediaType.APPLICATION_JSON_VALUE)
    Product changePrice(@PathVariable String sku, @RequestBody PriceChange change) {
        Product old = find(sku);
        Product updated = new Product(sku, old.name(), change.price(), Instant.now());
        products.put(sku, updated);
        return updated;
    }

    private Product find(String sku) {
        Product product = products.get(sku);
        if (product == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No product " + sku);
        }
        return product;
    }
}
