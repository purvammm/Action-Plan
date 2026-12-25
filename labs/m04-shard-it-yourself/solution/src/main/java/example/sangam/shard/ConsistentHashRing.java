package example.sangam.shard;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;

/**
 * Consistent hashing with virtual nodes.
 *
 * <p>The ring has 2^32 positions. Each node puts {@code vnodes} points on it, at {@code position(node + "#" + i)}
 * for i = 0 … vnodes − 1. A key sits at {@code position(key)} and belongs to the first point clockwise: the first
 * point whose position is at least the key's, wrapping past the top to the lowest point. Its replicas are the
 * next distinct nodes clockwise. Adding a node moves only the keys that now fall on the new node's points (about
 * 1/(n + 1) of them); removing one moves only its keys, to the next points clockwise.
 *
 * <p>{@code position(s)} is {@code mix32(fnv1a(s))} as an unsigned number. When two points land on the same
 * position, the node whose id sorts first keeps it. The course's JavaScript ring ({@code SDModels.ring}) does
 * exactly the same, so both give the same owners for the same keys.
 */
public final class ConsistentHashRing implements Router {
    /** The number of positions on the ring. */
    public static final long SPACE = 1L << 32;

    /** One virtual node: where it sits, which node it belongs to and its index. */
    public record Point(long position, String node, int vnode) {
    }

    private final int vnodes;
    private final LinkedHashSet<String> nodes = new LinkedHashSet<>();
    private final TreeMap<Long, Point> ring = new TreeMap<>();

    public ConsistentHashRing(Collection<String> nodes, int vnodes) {
        if (vnodes < 1) {
            throw new IllegalArgumentException("vnodes must be at least 1, got " + vnodes);
        }
        this.vnodes = vnodes;
        this.nodes.addAll(nodes);
        rebuild();
    }

    /** The ring position of a node point or a key: mix32(FNV-1a), unsigned (0 … 2^32 − 1). */
    public static long position(String s) {
        return Integer.toUnsignedLong(Fnv1a.mix32(Fnv1a.hash32(s)));
    }

    public void addNode(String node) {
        if (!nodes.add(node)) {
            throw new IllegalArgumentException(node + " is already on the ring");
        }
        rebuild();
    }

    public void removeNode(String node) {
        if (!nodes.remove(node)) {
            throw new IllegalArgumentException(node + " is not on the ring");
        }
        rebuild();
    }

    // Rebuilding from scratch keeps the tie rule simple: whatever the order of changes, a shared position
    // belongs to the node whose id sorts first.
    private void rebuild() {
        ring.clear();
        for (String node : nodes) {
            for (int i = 0; i < vnodes; i++) {
                Point p = new Point(position(node + "#" + i), node, i);
                Point existing = ring.get(p.position());
                if (existing == null || node.compareTo(existing.node()) < 0) {
                    ring.put(p.position(), p);
                }
            }
        }
    }

    /** The node that owns the key. */
    @Override
    public String route(String key) {
        return pointFor(key).node();
    }

    /** The point that owns the key: the first point clockwise from the key's position. */
    public Point pointFor(String key) {
        if (ring.isEmpty()) {
            throw new IllegalStateException("the ring has no nodes");
        }
        Map.Entry<Long, Point> e = ring.ceilingEntry(position(key));
        return (e != null ? e : ring.firstEntry()).getValue();
    }

    /** The owner and the next distinct nodes clockwise: {@code count} nodes, or every node if there are fewer. */
    public List<String> replicas(String key, int count) {
        List<String> out = new ArrayList<>();
        if (ring.isEmpty()) {
            return out;
        }
        int want = Math.min(count, nodes.size());
        long start = position(key);
        List<Point> clockwise = new ArrayList<>(ring.tailMap(start, true).values());
        clockwise.addAll(ring.headMap(start, false).values());
        for (Point p : clockwise) {
            if (out.size() == want) {
                break;
            }
            if (!out.contains(p.node())) {
                out.add(p.node());
            }
        }
        return out;
    }

    /** Positions owned by each node (they add up to 2^32): the arc from the previous point up to each point. */
    public Map<String, Long> arcs() {
        Map<String, Long> out = new LinkedHashMap<>();
        for (String node : nodes) {
            out.put(node, 0L);
        }
        if (ring.isEmpty()) {
            return out;
        }
        long previous = ring.lastKey() - SPACE;   // the last point, one lap back
        for (Point p : ring.values()) {
            out.merge(p.node(), p.position() - previous, Long::sum);
            previous = p.position();
        }
        return out;
    }

    /** Share of the ring owned by each node, 0 … 1. */
    public Map<String, Double> shares() {
        Map<String, Double> out = new LinkedHashMap<>();
        arcs().forEach((node, arc) -> out.put(node, (double) arc / SPACE));
        return out;
    }

    /** The points in ring order. */
    public List<Point> points() {
        return List.copyOf(ring.values());
    }

    /** An unmodifiable view of the points by position, for drawing the ring. */
    public NavigableMap<Long, Point> pointMap() {
        return java.util.Collections.unmodifiableNavigableMap(ring);
    }

    @Override
    public List<String> nodes() {
        return List.copyOf(nodes);
    }

    public int vnodes() {
        return vnodes;
    }
}
