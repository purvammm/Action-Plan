package example.sangam.shard;

import java.util.Collections;
import java.util.Map;
import java.util.TreeMap;
import java.util.TreeSet;

/**
 * A version vector: one counter per node that coordinated a write. Immutable.
 *
 * <p>Vector a happened before vector b when every counter of a is at most b's and at least one is smaller. When
 * neither happened before the other the writes were concurrent, and a store must keep both as siblings.
 */
public final class VersionVector {
    /** How two vectors relate. */
    public enum Order { EQUAL, BEFORE, AFTER, CONCURRENT }

    private static final VersionVector EMPTY = new VersionVector(new TreeMap<>());
    private final TreeMap<String, Integer> counters;

    private VersionVector(TreeMap<String, Integer> counters) {
        this.counters = counters;
    }

    public static VersionVector empty() {
        return EMPTY;
    }

    /** This vector with the node's counter one higher. */
    public VersionVector increment(String node) {
        TreeMap<String, Integer> next = new TreeMap<>(counters);
        next.merge(node, 1, Integer::sum);
        return new VersionVector(next);
    }

    /** The element-wise maximum: a vector that has seen everything both have seen. */
    public VersionVector merge(VersionVector other) {
        TreeMap<String, Integer> next = new TreeMap<>(counters);
        other.counters.forEach((k, v) -> next.merge(k, v, Math::max));
        return new VersionVector(next);
    }

    public Order compare(VersionVector other) {
        boolean less = false;
        boolean more = false;
        TreeSet<String> keys = new TreeSet<>(counters.keySet());
        keys.addAll(other.counters.keySet());
        for (String k : keys) {
            int x = counters.getOrDefault(k, 0);
            int y = other.counters.getOrDefault(k, 0);
            if (x < y) {
                less = true;
            }
            if (x > y) {
                more = true;
            }
        }
        if (less && more) {
            return Order.CONCURRENT;
        }
        if (less) {
            return Order.BEFORE;
        }
        return more ? Order.AFTER : Order.EQUAL;
    }

    public Map<String, Integer> counters() {
        return Collections.unmodifiableMap(counters);
    }

    /** For example {A:2 C:1}. */
    @Override
    public String toString() {
        StringBuilder sb = new StringBuilder("{");
        counters.forEach((k, v) -> sb.append(sb.length() > 1 ? " " : "").append(k).append(':').append(v));
        return sb.append('}').toString();
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof VersionVector v && v.counters.equals(counters);
    }

    @Override
    public int hashCode() {
        return counters.hashCode();
    }
}
