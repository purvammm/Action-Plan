package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;

@RestController
class ProductController {

    record Product(String sku, String name, BigDecimal price, long version) {
        String etag() {
            return "\"v" + version + "\"";               // a strong validator taken from the version
        }
    }

    record ProductUpdate(String name, BigDecimal price) {}

    private final Map<String, Product> products = new ConcurrentHashMap<>(Map.of("RR-SKU-0042",
            new Product("RR-SKU-0042", "Toned milk 500 ml", new BigDecimal("30.00"), 3)));

    @GetMapping("/products/{sku}")
    ResponseEntity<Product> get(@PathVariable String sku, WebRequest request) {
        Product product = products.get(sku);
        if (request.checkNotModified(product.etag())) {    // If-None-Match matches: 304, no body
            return null;
        }
        return ResponseEntity.ok().eTag(product.etag()).body(product);
    }

    @PutMapping("/products/{sku}")
    ResponseEntity<Product> update(@PathVariable String sku, @RequestBody ProductUpdate update,
            @RequestHeader(name = "If-Match", required = false) String ifMatch, WebRequest request) {
        if (ifMatch == null) {
            throw problem(HttpStatus.PRECONDITION_REQUIRED, "Send If-Match with the ETag you read");
        }
        Product current = products.get(sku);
        if (request.checkNotModified(current.etag())) {     // for PUT this means: If-Match does not match
            throw problem(HttpStatus.PRECONDITION_FAILED, "Product changed since you read it; it is now " + current.etag());
        }
        // The check above and this write must not interleave: compare the version again atomically.
        Product saved = products.computeIfPresent(sku, (k, p) -> p.version() != current.version() ? p
                : new Product(sku, update.name(), update.price(), p.version() + 1));
        if (saved.version() == current.version()) {
            throw problem(HttpStatus.PRECONDITION_FAILED, "Product changed while you were saving it");
        }
        return ResponseEntity.ok().eTag(saved.etag()).body(saved);
    }

    private static ErrorResponseException problem(HttpStatus status, String detail) {
        return new ErrorResponseException(status, ProblemDetail.forStatusAndDetail(status, detail), null);
    }
}
