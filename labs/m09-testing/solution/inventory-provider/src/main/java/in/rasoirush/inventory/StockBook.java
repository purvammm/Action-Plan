package in.rasoirush.inventory;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Component;

/**
 * Stock and reservations in memory. This module exists to verify order-service's contract inside one
 * build; the inventory-service of lab 5 keeps the same API on PostgreSQL with row locks.
 */
@Component
public class StockBook {

    public record Reservation(long reservationId, String storeCode, String sku, int quantity, int availableAfter) {
    }

    private final Map<String, Integer> available = new HashMap<>();
    private final Map<String, List<Reservation>> byOrder = new HashMap<>();
    private long lastId;

    public synchronized void stock(String storeCode, String sku, int packs) {
        available.put(storeCode + "|" + sku, packs);
    }

    public synchronized Optional<Reservation> reserve(String storeCode, String sku, int quantity, String orderRef) {
        int left = available.getOrDefault(storeCode + "|" + sku, 0);
        if (left < quantity) {
            return Optional.empty();
        }
        available.put(storeCode + "|" + sku, left - quantity);
        Reservation reservation = new Reservation(++lastId, storeCode, sku, quantity, left - quantity);
        byOrder.computeIfAbsent(storeCode + "|" + orderRef, key -> new ArrayList<>()).add(reservation);
        return Optional.of(reservation);
    }

    /** Gives back every reservation of the order; returns how many there were. */
    public synchronized int release(String storeCode, String orderRef) {
        List<Reservation> released = byOrder.getOrDefault(storeCode + "|" + orderRef, List.of());
        released.forEach(r -> available.merge(storeCode + "|" + r.sku(), r.quantity(), Integer::sum));
        byOrder.remove(storeCode + "|" + orderRef);
        return released.size();
    }

    public synchronized void clear() {
        available.clear();
        byOrder.clear();
    }
}
