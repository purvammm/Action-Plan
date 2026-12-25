package in.rasoirush.order;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    @GetMapping("/products/{sku}")
    Map<String, Object> product(@PathVariable String sku) {
        return Map.of("sku", sku, "name", "Toned milk 500 ml", "pricePaise", 3000);
    }

    @PutMapping("/products/{sku}")
    Map<String, Object> updateProduct(@PathVariable String sku, @RequestBody Map<String, Object> body) {
        return Map.of("sku", sku, "updated", true);
    }

    @GetMapping("/orders/{orderNumber}")
    Map<String, String> order(@PathVariable String orderNumber) {
        return Map.of("orderNumber", orderNumber);
    }

    @PostMapping("/orders/{orderNumber}/refund")
    Map<String, String> refund(@PathVariable String orderNumber) {
        return Map.of("orderNumber", orderNumber, "refund", "INITIATED");
    }

    @PatchMapping("/orders/{orderNumber}/address")
    @PreAuthorize("@orderAccess.isOwner(#orderNumber, authentication)")
    ResponseEntity<Void> changeAddress(@PathVariable String orderNumber, @RequestBody Map<String, String> body) {
        return ResponseEntity.noContent().build();
    }
}
