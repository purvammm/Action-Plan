package example.sangam.shard;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Decides which node stores a key. */
public interface Router {

    /** The node that owns the key. */
    String route(String key);

    /** The nodes this router spreads keys over, in their configured order. */
    List<String> nodes();

    /** Keys per node, with every node listed (in {@link #nodes()} order) even when it owns nothing. */
    static Map<String, Integer> loads(Router router, List<String> keys) {
        Map<String, Integer> load = new LinkedHashMap<>();
        for (String node : router.nodes()) {
            load.put(node, 0);
        }
        for (String key : keys) {
            load.merge(router.route(key), 1, Integer::sum);
        }
        return load;
    }

    /** How many keys a change of router moves (the keys whose owner differs). */
    static int moved(List<String> keys, Router before, Router after) {
        int moved = 0;
        for (String key : keys) {
            if (!before.route(key).equals(after.route(key))) {
                moved++;
            }
        }
        return moved;
    }

    /** The largest load divided by the mean load: 1.0 is perfectly even. */
    static double imbalance(Map<String, Integer> loads) {
        int max = 0;
        long total = 0;
        for (int v : loads.values()) {
            max = Math.max(max, v);
            total += v;
        }
        double mean = (double) total / loads.size();
        return mean == 0 ? 0 : max / mean;
    }
}
