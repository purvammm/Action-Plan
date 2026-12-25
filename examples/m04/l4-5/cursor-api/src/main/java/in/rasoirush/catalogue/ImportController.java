package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import in.rasoirush.catalogue.ProductRepository.Product;

/** A price-list import that takes longer than a client should wait: 202 plus a status resource. */
@RestController
class ImportController {

    record PriceRow(String sku, BigDecimal price) {}
    record PriceImport(List<PriceRow> rows) {}
    record ImportStatus(String id, String status, Integer updated) {}

    private final ProductRepository products;
    private final Map<String, ImportStatus> jobs = new ConcurrentHashMap<>();
    private final AtomicInteger ids = new AtomicInteger();

    ImportController(ProductRepository products) {
        this.products = products;
    }

    @PostMapping("/imports")
    ResponseEntity<ImportStatus> start(@RequestBody PriceImport request) {
        String id = "imp-%04d".formatted(ids.incrementAndGet());
        jobs.put(id, new ImportStatus(id, "RUNNING", null));
        Thread.ofVirtual().start(() -> run(id, request));
        return ResponseEntity.accepted()
                .location(URI.create("/imports/" + id))
                .header("Retry-After", "1")
                .body(jobs.get(id));
    }

    @GetMapping("/imports/{id}")
    ImportStatus status(@PathVariable String id) {
        ImportStatus status = jobs.get(id);
        if (status == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return status;
    }

    private void run(String id, PriceImport request) {
        try {
            Thread.sleep(1500);   // stands in for 40,000 rows of validation and writes
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return;
        }
        int updated = 0;
        for (PriceRow row : request.rows()) {
            Product p = products.find(row.sku()).orElse(null);
            if (p != null) {
                products.save(new Product(p.sku(), p.name(), row.price(), p.badge()));
                updated++;
            }
        }
        jobs.put(id, new ImportStatus(id, "SUCCEEDED", updated));
    }
}
