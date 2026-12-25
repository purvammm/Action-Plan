package example.sangam.shard;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Prints JSON for fixed seeds: ring ownership and moved keys for several node counts and virtual-node settings,
 * and quorum read classifications for several N, R and W settings. Each case carries its parameters in the form
 * the course's JavaScript models take, so {@code node tools/compare-models.mjs} can replay them there and compare.
 *
 * <pre>./mvnw -q exec:java -Dexec.mainClass=example.sangam.shard.ModelDump</pre>
 */
public final class ModelDump {
    private ModelDump() {
    }

    public static void main(String[] args) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("generator", ModelDump.class.getName());
        out.put("ring", ringCases());
        out.put("quorum", quorumCases());
        System.out.println(Json.write(out));
    }

    // ---------------------------------------------------------------- ring
    static List<Object> ringCases() {
        List<Object> cases = new ArrayList<>();
        List<String> four = List.of("A", "B", "C", "D");
        cases.add(ringCase("4 nodes, 1 vnode, add E", four, 1, 42, 2000, "E", null));
        cases.add(ringCase("4 nodes, 8 vnodes, add E", four, 8, 42, 2000, "E", null));
        cases.add(ringCase("4 nodes, 64 vnodes, add E", four, 64, 42, 2000, "E", null));
        cases.add(ringCase("5 nodes, 16 vnodes, remove C", List.of("A", "B", "C", "D", "E"), 16, 7, 3000, null, "C"));
        cases.add(ringCase("8 nodes, 32 vnodes, add node-9", List.of("node-1", "node-2", "node-3", "node-4", "node-5", "node-6", "node-7", "node-8"),
                32, 2027, 5000, "node-9", null));
        return cases;
    }

    static Map<String, Object> ringCase(String name, List<String> nodes, int vnodes, int keySeed, int count, String add, String remove) {
        List<String> keys = Keys.seeded(keySeed, count);
        List<String> next = new ArrayList<>(nodes);
        if (add != null) {
            next.add(add);
        }
        if (remove != null) {
            next.remove(remove);
        }
        ConsistentHashRing before = new ConsistentHashRing(nodes, vnodes);
        ConsistentHashRing after = new ConsistentHashRing(nodes, vnodes);
        if (add != null) {
            after.addNode(add);
        }
        if (remove != null) {
            after.removeNode(remove);
        }
        Map<String, Object> params = new LinkedHashMap<>();
        params.put("nodes", nodes);
        params.put("vnodes", vnodes);
        params.put("keySeed", keySeed);
        params.put("count", count);
        if (add != null) {
            params.put("add", add);
        }
        if (remove != null) {
            params.put("remove", remove);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("ring", routerResult(keys, before, after));
        result.put("modulo", routerResult(keys, new ModuloRouter(nodes), new ModuloRouter(next)));
        result.put("rendezvous", routerResult(keys, new RendezvousRouter(nodes), new RendezvousRouter(next)));
        result.put("arcsBefore", before.arcs());
        result.put("arcsAfter", after.arcs());
        Map<String, Object> owners = new LinkedHashMap<>();
        Map<String, Object> replicas = new LinkedHashMap<>();
        for (int i = 0; i < 25; i++) {
            owners.put(keys.get(i), before.route(keys.get(i)));
        }
        for (int i = 0; i < 10; i++) {
            replicas.put(keys.get(i), before.replicas(keys.get(i), 3));
        }
        result.put("owners", owners);
        result.put("replicas", replicas);
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("name", name);
        c.put("params", params);
        c.put("result", result);
        return c;
    }

    private static Map<String, Object> routerResult(List<String> keys, Router before, Router after) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("before", Router.loads(before, keys));
        r.put("after", Router.loads(after, keys));
        r.put("moved", Router.moved(keys, before, after));
        return r;
    }

    // ---------------------------------------------------------------- quorum
    static List<Object> quorumCases() {
        List<Object> cases = new ArrayList<>();
        cases.add(quorumCase("N3 R2 W2", QuorumConfig.builder().count(40).build()));
        cases.add(quorumCase("N3 R1 W1", QuorumConfig.builder().r(1).w(1).count(80).seed(7).build()));
        cases.add(quorumCase("N3 R1 W3", QuorumConfig.builder().r(1).w(3).count(60).seed(8).build()));
        cases.add(quorumCase("N3 R3 W1", QuorumConfig.builder().r(3).w(1).count(60).seed(9).build()));
        cases.add(quorumCase("N5 R2 W2, uneven latency", QuorumConfig.builder().n(5).r(2).w(2).latency(5, 5, 20, 40, 80).count(80).seed(10).build()));
        cases.add(quorumCase("N3 R2 W2, C's clock 80 ms behind (last-writer-wins)", QuorumConfig.builder().skew(0, 0, -80).count(80).seed(11).build()));
        cases.add(quorumCase("N3 R2 W2, C's clock 80 ms behind (version vectors)", QuorumConfig.builder().skew(0, 0, -80).mode(QuorumSimulator.Mode.VV).count(80).seed(11).build()));
        cases.add(quorumCase("N3 R2 W2, C crashed, read repair", QuorumConfig.builder().crash("C@400-2000").readRepair(true).count(60).seed(12).build()));
        cases.add(quorumCase("N3 R2 W2, B and C crashed, sloppy quorum", QuorumConfig.builder().crash("B@300-1500", "C@300-1500").sloppy(true).spares(2).count(60).seed(13).build()));
        cases.add(quorumCase("N3 R1 W1, C partitioned (version vectors)", QuorumConfig.builder().r(1).w(1).partition("C@300-1500").mode(QuorumSimulator.Mode.VV).count(60).seed(14).build()));
        cases.add(quorumCase("N3 R1 W2, B and C crashed, sloppy quorum and hinted handoff", QuorumConfig.builder().r(1).w(2).crash("B@200-1200", "C@200-1200")
                .sloppy(true).spares(2).count(80).gapMs(40).seed(15).build()));
        cases.add(quorumCase("N3 R2 W1, A and C partitioned, version vectors and read repair", QuorumConfig.builder().r(2).w(1).partition("A+C@100-900")
                .mode(QuorumSimulator.Mode.VV).readRepair(true).count(70).seed(16).build()));
        cases.add(quorumCase("Explicit schedule, lost update", QuorumConfig.builder().r(1).w(1).skew(0, 0, -50)
                .ops("w:A@0", "r:C@5", "w:C@20", "r:A@100", "r:B@300").build()));
        return cases;
    }

    static Map<String, Object> quorumCase(String name, QuorumConfig cfg) {
        QuorumSimulator.Report report = new QuorumSimulator(cfg).run();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("reads", report.reads());
        result.put("results", report.results());
        result.put("expected", report.expected());
        result.put("writes", report.writes());
        result.put("lost", report.lost());
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("name", name);
        c.put("params", params(cfg));
        c.put("result", result);
        return c;
    }

    /** The config in the JavaScript widget's terms (SDModels.quorum settings). */
    static Map<String, Object> params(QuorumConfig c) {
        Map<String, Object> p = new LinkedHashMap<>();
        p.put("n", c.n());
        p.put("r", c.r());
        p.put("w", c.w());
        p.put("latency", c.latency());
        p.put("jitter", c.jitter());
        p.put("skew", c.skew());
        p.put("mode", c.mode().name().toLowerCase(java.util.Locale.ROOT));
        p.put("sloppy", c.sloppy());
        p.put("spares", c.spares());
        p.put("spareLatency", c.spareLatency());
        p.put("readRepair", c.readRepair());
        p.put("timeoutMs", c.timeoutMs());
        p.put("handoffMs", c.handoffMs());
        p.put("crash", c.crash());
        p.put("partition", c.partition());
        p.put("ops", c.ops());
        p.put("count", c.count());
        p.put("writeShare", c.writeShare());
        p.put("gapMs", c.gapMs());
        p.put("settleMs", c.settleMs());
        p.put("seed", c.seed());
        return p;
    }
}
