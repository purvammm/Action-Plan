package example.sangam.shard;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ConsistentHashRingTest {
    private static final List<String> FOUR = List.of("A", "B", "C", "D");

    @Test
    void ownersReplicasAndArcsMatchTheJavaScriptRing() {
        ConsistentHashRing ring = new ConsistentHashRing(List.of("A", "B", "C"), 4);
        assertThat(ring.route("user:1")).isEqualTo("A");
        assertThat(ring.route("user:42")).isEqualTo("C");
        assertThat(ring.route("user:4242")).isEqualTo("C");
        assertThat(ring.route("order:9")).isEqualTo("C");
        assertThat(ring.replicas("user:1", 2)).containsExactly("A", "C");
        assertThat(ring.replicas("user:42", 2)).containsExactly("C", "B");
        assertThat(ring.replicas("order:9", 2)).containsExactly("C", "A");
        assertThat(ring.arcs()).isEqualTo(Map.of("A", 1469323245L, "B", 1060686486L, "C", 1764957565L));
    }

    @Test
    void arcsCoverTheWholeRing() {
        for (int vnodes : new int[] {1, 3, 50}) {
            ConsistentHashRing ring = new ConsistentHashRing(FOUR, vnodes);
            assertThat(ring.arcs().values().stream().mapToLong(Long::longValue).sum()).isEqualTo(ConsistentHashRing.SPACE);
            assertThat(ring.shares().values().stream().mapToDouble(Double::doubleValue).sum()).isCloseTo(1.0, within(1e-12));
        }
    }

    @Test
    void aKeyBelongsToTheFirstPointClockwise() {
        ConsistentHashRing ring = new ConsistentHashRing(FOUR, 8);
        for (String key : Keys.seeded(3, 200)) {
            long pos = ConsistentHashRing.position(key);
            ConsistentHashRing.Point owner = ring.pointFor(key);
            ConsistentHashRing.Point expected = ring.points().stream().filter(p -> p.position() >= pos).findFirst()
                    .orElse(ring.points().getFirst());
            assertThat(owner).isEqualTo(expected);
        }
    }

    @Test
    void addingANodeMovesOnlyTheKeysTheNewNodeNowOwns() {
        List<String> keys = Keys.seeded(42, 10_000);
        ConsistentHashRing before = new ConsistentHashRing(FOUR, 256);
        ConsistentHashRing after = new ConsistentHashRing(FOUR, 256);
        after.addNode("E");
        int moved = 0;
        for (String key : keys) {
            if (!before.route(key).equals(after.route(key))) {
                moved++;
                assertThat(after.route(key)).isEqualTo("E");
            }
        }
        assertThat(moved).isEqualTo(Router.moved(keys, before, after));
        assertThat(moved / (double) keys.size()).isBetween(0.15, 0.25);   // the theory says 1/5
    }

    @Test
    void removingANodeMovesOnlyItsOwnKeys() {
        List<String> keys = Keys.seeded(7, 5_000);
        ConsistentHashRing before = new ConsistentHashRing(List.of("A", "B", "C", "D", "E"), 64);
        ConsistentHashRing after = new ConsistentHashRing(List.of("A", "B", "C", "D", "E"), 64);
        after.removeNode("C");
        for (String key : keys) {
            if (!before.route(key).equals(after.route(key))) {
                assertThat(before.route(key)).isEqualTo("C");
            }
        }
        assertThat(after.nodes()).containsExactly("A", "B", "D", "E");
    }

    @Test
    void moreVirtualNodesEvenOutTheLoad() {
        List<String> keys = Keys.seeded(42, 20_000);
        double one = Router.imbalance(Router.loads(new ConsistentHashRing(FOUR, 1), keys));
        double many = Router.imbalance(Router.loads(new ConsistentHashRing(FOUR, 256), keys));
        assertThat(many).isLessThan(one).isLessThan(1.15);
    }

    @Test
    void replicasAreDistinctStartWithTheOwnerAndStopAtTheNodeCount() {
        ConsistentHashRing ring = new ConsistentHashRing(FOUR, 16);
        for (String key : Keys.seeded(5, 100)) {
            List<String> r = ring.replicas(key, 3);
            assertThat(r).hasSize(3).doesNotHaveDuplicates().startsWith(ring.route(key));
        }
        assertThat(ring.replicas("user:1", 9)).hasSize(4).doesNotHaveDuplicates();
    }

    @Test
    void theOrderOfChangesDoesNotMatter() {
        ConsistentHashRing a = new ConsistentHashRing(List.of("A", "B"), 32);
        a.addNode("C");
        a.addNode("D");
        ConsistentHashRing b = new ConsistentHashRing(List.of("D", "C", "B", "A"), 32);
        for (String key : Keys.seeded(9, 500)) {
            assertThat(a.route(key)).isEqualTo(b.route(key));
        }
    }

    @Test
    void rejectsBadChanges() {
        ConsistentHashRing ring = new ConsistentHashRing(FOUR, 2);
        assertThatThrownBy(() -> ring.addNode("A")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> ring.removeNode("Z")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new ConsistentHashRing(FOUR, 0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new ConsistentHashRing(List.of(), 4).route("k")).isInstanceOf(IllegalStateException.class);
    }
}
