package example.sangam.shard;

import java.util.List;

/**
 * Rendezvous (highest random weight) hashing: every node scores the key with {@code hash(node + ":" + key)} and
 * the highest score wins; on a tie the node whose id sorts first wins. Adding a node moves only the keys the
 * new node now wins (about 1/(n + 1)); removing one moves only its own keys. Routing costs O(n) per key.
 */
public final class RendezvousRouter implements Router {
    private final List<String> nodes;

    public RendezvousRouter(List<String> nodes) {
        if (nodes.isEmpty()) {
            throw new IllegalArgumentException("a router needs at least one node");
        }
        this.nodes = List.copyOf(nodes);
    }

    @Override
    public String route(String key) {
        String best = null;
        long bestScore = -1;
        for (String node : nodes) {
            long score = Fnv1a.unsigned(node + ":" + key);
            if (score > bestScore || (score == bestScore && node.compareTo(best) < 0)) {
                best = node;
                bestScore = score;
            }
        }
        return best;
    }

    @Override
    public List<String> nodes() {
        return nodes;
    }
}
