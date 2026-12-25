package example.sangam.shard;

import java.util.List;
import java.util.Map;

/**
 * The M4 experiments in a terminal: how many keys move when a fifth node joins under modulo, consistent and
 * rendezvous hashing, and how often quorum reads are stale for different R and W.
 *
 * <pre>./mvnw -q exec:java</pre>
 */
public final class Main {
    private Main() {
    }

    public static void main(String[] args) {
        List<String> keys = Keys.seeded(42, 10_000);
        List<String> four = List.of("A", "B", "C", "D");
        List<String> five = List.of("A", "B", "C", "D", "E");
        System.out.println("Keys that move when node E joins A, B, C and D (10,000 keys; the ideal is 1/5 = 20%):");
        System.out.printf("  %-28s %7s %7s %10s%n", "router", "moved", "share", "imbalance");
        row("modulo (hash mod n)", keys, new ModuloRouter(four), new ModuloRouter(five));
        for (int vnodes : new int[] {1, 8, 64, 256}) {
            ConsistentHashRing before = new ConsistentHashRing(four, vnodes);
            ConsistentHashRing after = new ConsistentHashRing(four, vnodes);
            after.addNode("E");
            row("consistent, " + vnodes + " vnode" + (vnodes == 1 ? "" : "s"), keys, before, after);
        }
        row("rendezvous", keys, new RendezvousRouter(four), new RendezvousRouter(five));

        System.out.println();
        System.out.println("Quorum reads with N = 3 (latency 5, 10 and 40 ms, 300 operations, seed 5):");
        System.out.printf("  %-3s %-3s %-9s %12s %8s%n", "R", "W", "R + W > N", "stale reads", "failed");
        for (int[] rw : new int[][] {{1, 1}, {1, 2}, {2, 1}, {2, 2}, {1, 3}, {3, 1}}) {
            QuorumSimulator.Report rep = new QuorumSimulator(QuorumConfig.builder().r(rw[0]).w(rw[1]).count(300).build()).run();
            long stale = rep.reads().values().stream().filter("stale"::equals).count();
            long failed = rep.reads().values().stream().filter("failed"::equals).count();
            System.out.printf("  %-3d %-3d %-9s %5d of %-4d %8d%n", rw[0], rw[1], rw[0] + rw[1] > 3 ? "yes" : "no", stale, rep.reads().size(), failed);
        }
        QuorumSimulator.Report skewed = new QuorumSimulator(QuorumConfig.builder().skew(0, 0, -80).count(300).build()).run();
        System.out.println("  R 2, W 2 with C's clock 80 ms behind: " + skewed.lost().size() + " acknowledged writes lost to last-writer-wins " + skewed.lost());
    }

    private static void row(String name, List<String> keys, Router before, Router after) {
        int moved = Router.moved(keys, before, after);
        Map<String, Integer> load = Router.loads(after, keys);
        System.out.printf("  %-28s %7d %6.1f%% %10.2f%n", name, moved, 100.0 * moved / keys.size(), Router.imbalance(load));
    }
}
