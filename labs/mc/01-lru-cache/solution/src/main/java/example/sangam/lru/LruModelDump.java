package example.sangam.lru;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Prints JSON with the eviction order (and hits and final order) of {@link LruCache} on seeded operation streams,
 * with each case's parameters, so {@code node tools/compare-models.mjs} can replay the same streams through the
 * course's cache simulator ({@code SDModels.cache.replay("lru", …)}) and compare.
 *
 * <pre>./mvnw -q exec:java -Dexec.mainClass=example.sangam.lru.LruModelDump</pre>
 */
public final class LruModelDump {
    private LruModelDump() {
    }

    /** One operation of a stream: a get or a put of a key. */
    public record Op(boolean get, String key) {
    }

    /**
     * The seeded stream, identical to {@code SDModels.cache.ops}: for each operation u decides get (u &lt; getShare)
     * or put, then v picks key k&lt;floor(v × v × keys)&gt; (skewed towards small numbers) or k&lt;floor(v × keys)&gt;.
     */
    public static List<Op> operations(int seed, int count, int keys, double getShare, boolean skewed) {
        Mulberry32 rand = new Mulberry32(seed);
        List<Op> ops = new ArrayList<>(count);
        for (int i = 0; i < count; i++) {
            boolean get = rand.nextDouble() < getShare;
            double v = rand.nextDouble();
            int idx = (int) Math.floor(skewed ? v * v * keys : v * keys);
            ops.add(new Op(get, "k" + idx));
        }
        return ops;
    }

    public static void main(String[] args) {
        List<Object> cases = new ArrayList<>();
        cases.add(dumpCase("capacity 8, 30 keys, skewed", 1, 8, 2000, 30, 0.6, true));
        cases.add(dumpCase("capacity 3, 6 keys, uniform", 2, 3, 500, 6, 0.5, false));
        cases.add(dumpCase("capacity 50, 400 keys, skewed", 3, 50, 20000, 400, 0.7, true));
        cases.add(dumpCase("capacity 1, 4 keys, uniform", 4, 1, 300, 4, 0.5, false));
        cases.add(dumpCase("capacity 100, 100 keys (fits), uniform", 5, 100, 5000, 100, 0.5, false));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("generator", LruModelDump.class.getName());
        out.put("lru", cases);
        System.out.println(Json.write(out));
    }

    static Map<String, Object> dumpCase(String name, int seed, int capacity, int count, int keys, double getShare, boolean skewed) {
        List<String> evictions = new ArrayList<>();
        List<Integer> hits = new ArrayList<>();
        LruCache<String, Integer> cache = new LruCache<>(capacity, (k, v) -> evictions.add(k));
        List<Op> ops = operations(seed, count, keys, getShare, skewed);
        for (int i = 0; i < ops.size(); i++) {
            Op op = ops.get(i);
            if (op.get()) {
                if (cache.get(op.key()).isPresent()) {
                    hits.add(i);
                }
            } else {
                cache.put(op.key(), i);
            }
        }
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("seed", seed);
        params.put("capacity", capacity);
        params.put("count", count);
        params.put("keys", keys);
        params.put("getShare", getShare);
        params.put("skewed", skewed);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("evictions", evictions);
        result.put("hits", hits);
        result.put("size", cache.size());
        result.put("order", cache.keysByRecency());
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("name", name);
        c.put("params", params);
        c.put("result", result);
        return c;
    }
}
