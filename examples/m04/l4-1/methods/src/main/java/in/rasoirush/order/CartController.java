package in.rasoirush.order;

import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class CartController {

    record Quantity(int quantity) {}
    record Cart(String customer, Map<String, Integer> items) {}

    private final Map<String, Map<String, Integer>> carts = new ConcurrentHashMap<>();

    // PUT replaces the line at a URI the client names: sending it twice leaves the same state.
    @PutMapping("/carts/{customer}/items/{sku}")
    Cart setQuantity(@PathVariable String customer, @PathVariable String sku, @RequestBody Quantity body) {
        Map<String, Integer> items = carts.computeIfAbsent(customer, c -> new ConcurrentHashMap<>());
        items.put(sku, body.quantity());
        return new Cart(customer, new TreeMap<>(items));
    }

    // DELETE is idempotent in its effect; the second response is a 404 because the line is gone.
    @DeleteMapping("/carts/{customer}/items/{sku}")
    ResponseEntity<Void> remove(@PathVariable String customer, @PathVariable String sku) {
        Map<String, Integer> items = carts.getOrDefault(customer, Map.of());
        return items.remove(sku) != null ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}
