package example.sangam.shard;

import java.util.List;

/**
 * {@code nodes[hash(key) mod n]}: even and simple, but changing n changes the owner of almost every key
 * (about n/(n + 1) of them when a node is added).
 */
public final class ModuloRouter implements Router {
    private final List<String> nodes;

    public ModuloRouter(List<String> nodes) {
        if (nodes.isEmpty()) {
            throw new IllegalArgumentException("a router needs at least one node");
        }
        this.nodes = List.copyOf(nodes);
    }

    @Override
    public String route(String key) {
        return nodes.get(Integer.remainderUnsigned(Fnv1a.hash32(key), nodes.size()));
    }

    @Override
    public List<String> nodes() {
        return nodes;
    }
}
