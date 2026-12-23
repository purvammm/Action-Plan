import java.lang.reflect.Field;
import java.util.HashMap;
import java.util.Map;

// Peeks inside java.util.HashMap with reflection to show resizing and
// treeification. Run with: java --add-opens java.base/java.util=ALL-UNNAMED HashMapPeek.java
public class HashMapPeek {

    // Every BadKey has the same hash code, so all of them collide.
    record BadKey(String sku) implements Comparable<BadKey> {
        @Override public int hashCode() { return 42; }
        @Override public int compareTo(BadKey other) { return sku.compareTo(other.sku); }
    }

    public static void main(String[] args) throws Exception {
        Map<String, Integer> stock = new HashMap<>();
        int lastLength = 0;
        for (int i = 1; i <= 100; i++) {
            stock.put("RR-SKU-%04d".formatted(i), i);
            int length = tableLength(stock);
            if (length != lastLength) {
                System.out.printf("size %3d -> table length %3d, next resize after %d entries%n",
                        stock.size(), length, (int) (length * 0.75));
                lastLength = length;
            }
        }

        String key = "RR-SKU-0042";
        int h = key.hashCode();
        int spread = h ^ (h >>> 16);          // what HashMap.hash() does
        int bucket = spread & (lastLength - 1); // index = hash mod table length
        System.out.printf("%n\"%s\": hashCode %d, spread %d, bucket %d of %d%n%n",
                key, h, spread, bucket, lastLength);

        Map<BadKey, Integer> bad = new HashMap<>();
        for (int i = 1; i <= 11; i++) {
            bad.put(new BadKey("RR-SKU-%04d".formatted(i)), i);
            System.out.printf("colliding keys %2d: table length %2d, bin type %s%n",
                    i, tableLength(bad), binType(bad));
        }
    }

    static int tableLength(Map<?, ?> map) throws Exception {
        Object[] table = table(map);
        return table == null ? 0 : table.length;
    }

    static String binType(Map<?, ?> map) throws Exception {
        for (Object bin : table(map)) {
            if (bin != null) return bin.getClass().getSimpleName();
        }
        return "none";
    }

    static Object[] table(Map<?, ?> map) throws Exception {
        Field f = HashMap.class.getDeclaredField("table");
        f.setAccessible(true);
        return (Object[]) f.get(map);
    }
}
