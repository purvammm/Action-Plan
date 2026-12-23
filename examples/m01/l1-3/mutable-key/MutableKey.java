import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

public class MutableKey {

    // A mutable key: equals and hashCode depend on a field that can change.
    static final class CartKey {
        String customer;
        CartKey(String customer) { this.customer = customer; }
        @Override public boolean equals(Object o) {
            return o instanceof CartKey k && Objects.equals(customer, k.customer);
        }
        @Override public int hashCode() { return Objects.hash(customer); }
    }

    // equals overridden, hashCode forgotten.
    static final class HalfKey {
        final String sku;
        HalfKey(String sku) { this.sku = sku; }
        @Override public boolean equals(Object o) {
            return o instanceof HalfKey k && sku.equals(k.sku);
        }
    }

    // A record gets value-based equals and hashCode, and its fields are final.
    record SkuKey(String sku) {}

    public static void main(String[] args) {
        Map<CartKey, Integer> carts = new HashMap<>();
        CartKey key = new CartKey("Ananya");
        carts.put(key, 3);
        key.customer = "Rohan";                         // mutate after insertion
        System.out.println("mutated key found: " + carts.get(key));
        System.out.println("original value found: " + carts.get(new CartKey("Ananya")));
        System.out.println("entries in the map: " + carts.size());

        Set<HalfKey> half = new HashSet<>();
        half.add(new HalfKey("RR-SKU-0042"));
        half.add(new HalfKey("RR-SKU-0042"));
        System.out.println("HalfKey set size: " + half.size());

        Set<SkuKey> skus = new HashSet<>();
        skus.add(new SkuKey("RR-SKU-0042"));
        skus.add(new SkuKey("RR-SKU-0042"));
        System.out.println("SkuKey set size: " + skus.size());
    }
}
