package example.sangam.shard;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A discrete-event simulation of leaderless quorum replication for one key (Dynamo-style), in integer milliseconds.
 *
 * <ul>
 *   <li>Home replicas A, B, C, … and, with a sloppy quorum, spares S1, S2, S3. Every node hangs off a backbone
 *       with its own one-way latency: a message from x to y takes lat[x] + lat[y] + jitter, where jitter is a seeded
 *       integer 0 … jitter drawn when the message is sent. A node's messages to itself take 0 ms and draw nothing.</li>
 *   <li>A message is delivered if its destination is up when it arrives and no partition separates the two nodes
 *       when it is sent or when it arrives. Crashed nodes keep their data. Coordinators are home replicas.</li>
 *   <li>Write via x at t: last-writer-wins stamps it with x's clock (t + skew[x]); version vectors take the merge of
 *       x's own copy and add one to x's counter. The write goes to every home replica; with a sloppy quorum a home
 *       replica that x cannot reach at t is replaced by the next reachable spare, which keeps a hint. The write
 *       succeeds when W nodes acknowledge within the time-out; otherwise it fails, and nodes that applied it keep it.</li>
 *   <li>Read via x: asks every home replica and completes with the first R responses (the newest version, or the
 *       merged siblings). With read repair, x keeps collecting until every home replica answered or the time-out,
 *       then sends the newest version to each responder whose copy differs.</li>
 *   <li>Hinted handoff: every handoffMs each spare sends its hints home when it can reach the home replica (again
 *       after a time-out without an acknowledgement) and deletes a hint when it is acknowledged.</li>
 *   <li>A read is fresh if it returns the latest write acknowledged before it started, or a later one; stale if
 *       it returns something older; failed with fewer than R responses. Under last-writer-wins an acknowledged
 *       write is lost when an earlier-issued write that reached some node carries a later timestamp.</li>
 * </ul>
 *
 * <p>The course's quorum widget ({@code SDModels.quorum}) implements the same rules, processes events in the same
 * order (time, then the order they were scheduled) and draws the same random numbers, so both classify every read
 * identically; {@code tools/compare-models.mjs} checks it.
 */
public final class QuorumSimulator {

    public enum Mode { LWW, VV }

    public enum Kind { WRITE, READ }

    /** One scheduled operation: ids are 1, 2, 3, … in time order; via is the coordinator's index. */
    public record Operation(int id, int time, Kind kind, int via) {
    }

    /** What a run produced. Read classes are "fresh", "stale" or "failed"; write statuses "ok" or "failed". */
    public record Report(Map<Integer, String> reads, Map<Integer, List<Integer>> results, Map<Integer, Integer> expected,
                         Map<Integer, String> writes, List<Integer> lost, List<String> warnings, List<String> log) {
    }

    // ---------------------------------------------------------------- the moving parts
    /** A stored version: last-writer-wins uses ts, version vectors use vv. */
    record Version(int writeId, long ts, VersionVector vv) {
    }

    private record Window(List<Integer> nodes, int from, int to) {
    }

    private static final class Hint {
        final int id;
        final int forNode;
        final Version version;
        Integer sentAt;

        Hint(int id, int forNode, Version version) {
            this.id = id;
            this.forNode = forNode;
            this.version = version;
        }
    }

    private static final class Node {
        final String name;
        Version lww;
        final List<Version> siblings = new ArrayList<>();
        final List<Hint> hints = new ArrayList<>();

        Node(String name) {
            this.name = name;
        }
    }

    private record Response(int from, List<Version> versions) {
    }

    private static final class Op {
        final Operation spec;
        String status = "pending";
        final List<Integer> acks = new ArrayList<>();
        final List<Response> responses = new ArrayList<>();
        Integer doneAt;
        Long ts;
        int applied;
        List<Integer> result;
        int expected;
        String readClass;
        boolean repairDone;
        boolean lost;

        Op(Operation spec) {
            this.spec = spec;
        }

        int id() {
            return spec.id();
        }
    }

    private enum MsgKind { WRITE, ACK, READ, RESP, REPAIR, HINT, HINT_ACK }

    private sealed interface Payload permits Start, Timeout, Handoff, Message {
    }

    private record Start(int op) implements Payload {
    }

    private record Timeout(int op) implements Payload {
    }

    private record Handoff() implements Payload {
    }

    private record Message(int from, int to, int sentAt, MsgKind kind, int op, Integer hintFor, List<Version> versions,
                           int hint) implements Payload {
    }

    private record Event(int time, long seq, Payload payload) {
    }

    private static final String HOME = "ABCDEFG";
    private static final Pattern OP = Pattern.compile("^\\s*(w|r|write|read)\\s*:\\s*([A-G])\\s*@\\s*(\\d+)\\s*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern WINDOW = Pattern.compile("^\\s*([A-GS1-3+\\s]+?)\\s*@\\s*(\\d+)\\s*-\\s*(\\d+)\\s*$", Pattern.CASE_INSENSITIVE);

    private final QuorumConfig cfg;
    private final int n;
    private final List<String> names = new ArrayList<>();
    private final int[] lat;
    private final int[] skew;
    private final Mulberry32 rand;
    private final List<Window> crashes;
    private final List<Window> partitions;
    private final Node[] nodes;
    private final List<Op> ops = new ArrayList<>();
    private final PriorityQueue<Event> queue = new PriorityQueue<>(Comparator.comparingInt(Event::time).thenComparingLong(Event::seq));
    private final List<String> warnings = new ArrayList<>();
    private final List<String> log = new ArrayList<>();
    private final int endMs;
    private long seq;
    private int hintSeq;

    public QuorumSimulator(QuorumConfig cfg) {
        this.cfg = cfg;
        this.n = cfg.n();
        int spares = cfg.sloppy() ? cfg.spares() : 0;
        for (int i = 0; i < n; i++) {
            names.add(String.valueOf(HOME.charAt(i)));
        }
        for (int i = 1; i <= spares; i++) {
            names.add("S" + i);
        }
        lat = new int[names.size()];
        skew = new int[names.size()];
        for (int i = 0; i < names.size(); i++) {
            lat[i] = i < n ? (i < cfg.latency().size() ? cfg.latency().get(i) : 10) : cfg.spareLatency();
            skew[i] = i < n && i < cfg.skew().size() ? cfg.skew().get(i) : 0;
        }
        rand = new Mulberry32(cfg.seed());
        List<Operation> schedule = cfg.ops().isEmpty()
                ? schedule(rand, n, cfg.count(), cfg.writeShare(), cfg.gapMs())
                : parseOps(cfg.ops());
        crashes = parseWindows(cfg.crash(), "crash");
        partitions = parseWindows(cfg.partition(), "partition");
        nodes = new Node[names.size()];
        for (int i = 0; i < nodes.length; i++) {
            nodes[i] = new Node(names.get(i));
        }
        for (Operation o : schedule) {
            ops.add(new Op(o));
        }
        endMs = (schedule.isEmpty() ? 0 : schedule.getLast().time()) + cfg.timeoutMs() + cfg.settleMs();
        for (Op op : ops) {
            push(op.spec.time(), new Start(op.id()));
        }
        if (spares > 0) {
            push(cfg.handoffMs(), new Handoff());
        }
    }

    /**
     * The seeded schedule: t starts at 0; for each operation t += 1 + floor(rand × 2 × gapMs), then it is a write
     * when rand &lt; writeShare, and its coordinator is floor(rand × n).
     */
    public static List<Operation> schedule(Mulberry32 rand, int n, int count, double writeShare, int gapMs) {
        List<Operation> out = new ArrayList<>();
        int t = 0;
        for (int i = 0; i < count; i++) {
            t += 1 + (int) Math.floor(rand.nextDouble() * 2 * gapMs);
            Kind kind = rand.nextDouble() < writeShare ? Kind.WRITE : Kind.READ;
            int via = (int) Math.floor(rand.nextDouble() * n);
            out.add(new Operation(i + 1, t, kind, via));
        }
        return out;
    }

    private List<Operation> parseOps(List<String> specs) {
        record Parsed(int time, Kind kind, int via) {
        }
        List<Parsed> parsed = new ArrayList<>();
        for (String s : specs) {
            Matcher m = OP.matcher(s);
            int via = m.matches() ? names.indexOf(m.group(2).toUpperCase(Locale.ROOT)) : -1;
            if (via < 0 || via >= n) {
                warnings.add("operation \"" + s + "\" is not in the form w:A@0 or r:B@40 with a home replica (ignored)");
                continue;
            }
            Kind kind = m.group(1).toLowerCase(Locale.ROOT).startsWith("w") ? Kind.WRITE : Kind.READ;
            parsed.add(new Parsed(Integer.parseInt(m.group(3)), kind, via));
        }
        parsed.sort(Comparator.comparingInt(Parsed::time));   // stable: equal times keep their written order
        List<Operation> out = new ArrayList<>();
        for (int i = 0; i < parsed.size(); i++) {
            Parsed p = parsed.get(i);
            out.add(new Operation(i + 1, p.time(), p.kind(), p.via()));
        }
        return out;
    }

    private List<Window> parseWindows(List<String> specs, String what) {
        List<Window> out = new ArrayList<>();
        for (String s : specs) {
            Matcher m = WINDOW.matcher(s);
            if (!m.matches()) {
                warnings.add(what + " \"" + s + "\" is not in the form C@1000-3000 (ignored)");
                continue;
            }
            List<Integer> idx = new ArrayList<>();
            for (String part : m.group(1).split("\\+")) {
                idx.add(names.indexOf(part.trim().toUpperCase(Locale.ROOT)));
            }
            if (idx.contains(-1)) {
                warnings.add(what + " \"" + s + "\" names an unknown node (ignored)");
                continue;
            }
            out.add(new Window(idx, Integer.parseInt(m.group(2)), Integer.parseInt(m.group(3))));
        }
        return out;
    }

    // ---------------------------------------------------------------- the network
    private void push(int time, Payload p) {
        queue.add(new Event(time, seq++, p));
    }

    private boolean up(int node, int t) {
        for (Window w : crashes) {
            if (w.nodes().contains(node) && w.from() <= t && t < w.to()) {
                return false;
            }
        }
        return true;
    }

    private boolean connected(int a, int b, int t) {
        for (Window p : partitions) {
            if (p.from() <= t && t < p.to() && p.nodes().contains(a) != p.nodes().contains(b)) {
                return false;
            }
        }
        return true;
    }

    private boolean reachable(int from, int to, int t) {
        return up(to, t) && connected(from, to, t);
    }

    private void send(int t, int from, int to, MsgKind kind, int op, Integer hintFor, List<Version> versions, int hint) {
        if (!up(from, t)) {
            return;
        }
        int delay = 0;
        if (from != to) {
            delay = lat[from] + lat[to] + (int) Math.floor(rand.nextDouble() * (cfg.jitter() + 1));
        }
        push(t + delay, new Message(from, to, t, kind, op, hintFor, versions, hint));
    }

    // ---------------------------------------------------------------- versions
    private static boolean newer(Version a, Version b) {
        if (b == null) {
            return a != null;
        }
        return a != null && (a.ts() > b.ts() || (a.ts() == b.ts() && a.writeId() > b.writeId()));
    }

    /** Adds incoming siblings to a sibling list, dropping what they supersede; true when the list changed. */
    static boolean addSiblings(List<Version> list, List<Version> incoming) {
        boolean changed = false;
        for (Version v : incoming) {
            boolean known = list.stream().anyMatch(s -> s.writeId() == v.writeId());
            boolean covered = list.stream().anyMatch(s -> {
                VersionVector.Order o = s.vv().compare(v.vv());
                return o == VersionVector.Order.AFTER || o == VersionVector.Order.EQUAL;
            });
            if (known || covered) {
                continue;
            }
            for (int i = list.size() - 1; i >= 0; i--) {
                if (v.vv().compare(list.get(i).vv()) == VersionVector.Order.AFTER) {
                    list.remove(i);
                }
            }
            list.add(v);
            changed = true;
        }
        return changed;
    }

    private List<Version> versionsOf(int node) {
        Node x = nodes[node];
        if (cfg.mode() == Mode.LWW) {
            return x.lww == null ? List.of() : List.of(x.lww);
        }
        return List.copyOf(x.siblings);
    }

    private boolean apply(int node, List<Version> versions) {
        Node x = nodes[node];
        if (cfg.mode() == Mode.LWW) {
            boolean changed = false;
            for (Version v : versions) {
                if (newer(v, x.lww)) {
                    x.lww = v;
                    changed = true;
                }
            }
            return changed;
        }
        return addSiblings(x.siblings, versions);
    }

    private List<Version> merge(List<Response> responses) {
        List<Version> out = new ArrayList<>();
        if (cfg.mode() == Mode.LWW) {
            Version best = null;
            for (Response r : responses) {
                for (Version v : r.versions()) {
                    if (newer(v, best)) {
                        best = v;
                    }
                }
            }
            if (best != null) {
                out.add(best);
            }
        } else {
            for (Response r : responses) {
                addSiblings(out, r.versions());
            }
        }
        return out;
    }

    private static List<Integer> ids(List<Version> versions) {
        return versions.stream().map(Version::writeId).sorted().toList();
    }

    // ---------------------------------------------------------------- the run
    /** Replays the schedule to the end and reports every read's class, every write's status and the lost writes. */
    public Report run() {
        while (!queue.isEmpty()) {
            Event e = queue.poll();
            handle(e.time(), e.payload());
        }
        List<Integer> lost = findLost();
        Map<Integer, String> reads = new LinkedHashMap<>();
        Map<Integer, List<Integer>> results = new LinkedHashMap<>();
        Map<Integer, Integer> expected = new LinkedHashMap<>();
        Map<Integer, String> writes = new LinkedHashMap<>();
        for (Op op : ops) {
            if (op.spec.kind() == Kind.READ) {
                reads.put(op.id(), op.readClass);
                if (op.result != null) {
                    results.put(op.id(), op.result);
                    expected.put(op.id(), op.expected);
                }
            } else {
                writes.put(op.id(), op.status);
            }
        }
        return new Report(reads, results, expected, writes, lost, List.copyOf(warnings), List.copyOf(log));
    }

    private Op op(int id) {
        return ops.get(id - 1);
    }

    private String label(Op op) {
        return (op.spec.kind() == Kind.WRITE ? "Write " : "Read ") + op.id();
    }

    private void handle(int t, Payload payload) {
        switch (payload) {
            case Start s -> start(op(s.op()), t);
            case Timeout to -> timeout(op(to.op()), t);
            case Handoff h -> handoff(t);
            case Message m -> deliver(m, t);
        }
    }

    private void start(Op op, int t) {
        int x = op.spec.via();
        if (!up(x, t)) {
            fail(op, t);
            log.add(label(op) + " via " + names.get(x) + " failed at once: " + names.get(x) + " is down.");
            return;
        }
        if (op.spec.kind() == Kind.WRITE) {
            Version version;
            if (cfg.mode() == Mode.LWW) {
                op.ts = (long) t + skew[x];
                version = new Version(op.id(), op.ts, null);
            } else {
                VersionVector context = VersionVector.empty();
                for (Version v : nodes[x].siblings) {
                    context = context.merge(v.vv());
                }
                version = new Version(op.id(), 0, context.increment(names.get(x)));
            }
            op.applied = 0;
            List<int[]> targets = new ArrayList<>();   // {node, hintFor or -1}
            List<Integer> usedSpares = new ArrayList<>();
            for (int h = 0; h < n; h++) {
                if (!cfg.sloppy() || reachable(x, h, t)) {
                    targets.add(new int[] {h, -1});
                    continue;
                }
                for (int s = n; s < names.size(); s++) {
                    if (!usedSpares.contains(s) && reachable(x, s, t)) {
                        usedSpares.add(s);
                        targets.add(new int[] {s, h});
                        break;
                    }
                }
            }
            for (int[] tg : targets) {
                send(t, x, tg[0], MsgKind.WRITE, op.id(), tg[1] < 0 ? null : tg[1], List.of(version), 0);
            }
            push(t + cfg.timeoutMs(), new Timeout(op.id()));
            log.add(label(op) + " via " + names.get(x) + " at " + t + " ms" + (op.ts != null ? " with timestamp " + op.ts : " with " + version.vv())
                    + ": sent to " + targets.size() + " node(s); it needs " + cfg.w() + ".");
            return;
        }
        for (int h = 0; h < n; h++) {
            send(t, x, h, MsgKind.READ, op.id(), null, List.of(), 0);
        }
        push(t + cfg.timeoutMs(), new Timeout(op.id()));
        log.add(label(op) + " via " + names.get(x) + " at " + t + " ms: waits for " + cfg.r() + " response(s).");
    }

    private void fail(Op op, int t) {
        op.status = "failed";
        op.doneAt = t;
        if (op.spec.kind() == Kind.READ) {
            op.readClass = "failed";
        }
    }

    private void timeout(Op op, int t) {
        if (op.status.equals("ok") && op.spec.kind() == Kind.READ && cfg.readRepair() && !op.repairDone) {
            repair(op, t);
            return;
        }
        if (!op.status.equals("pending")) {
            return;
        }
        fail(op, t);
        log.add(label(op) + " failed at " + t + " ms (time-out).");
    }

    private void handoff(int t) {
        for (int s = n; s < names.size(); s++) {
            if (!up(s, t)) {
                continue;
            }
            for (Hint h : nodes[s].hints) {
                if (h.sentAt != null && t - h.sentAt < cfg.timeoutMs()) {
                    continue;
                }
                if (!reachable(s, h.forNode, t)) {
                    continue;
                }
                h.sentAt = t;
                send(t, s, h.forNode, MsgKind.HINT, 0, null, List.of(h.version), h.id);
                log.add("Hinted handoff at " + t + " ms: " + names.get(s) + " -> " + names.get(h.forNode) + " (w" + h.version.writeId() + ").");
            }
        }
        if (t + cfg.handoffMs() <= endMs) {
            push(t + cfg.handoffMs(), new Handoff());
        }
    }

    private void deliver(Message m, int t) {
        boolean deliverable = up(m.to(), t) && connected(m.from(), m.to(), m.sentAt()) && connected(m.from(), m.to(), t);
        if (!deliverable) {
            return;
        }
        Node node = nodes[m.to()];
        switch (m.kind()) {
            case WRITE -> {
                if (m.hintFor() != null) {
                    node.hints.add(new Hint(++hintSeq, m.hintFor(), m.versions().getFirst()));
                } else {
                    apply(m.to(), m.versions());
                }
                op(m.op()).applied++;
                send(t, m.to(), m.from(), MsgKind.ACK, m.op(), null, List.of(), 0);
            }
            case ACK -> {
                Op op = op(m.op());
                if (!op.status.equals("pending") || op.acks.contains(m.from())) {
                    return;
                }
                op.acks.add(m.from());
                if (op.acks.size() < cfg.w()) {
                    return;
                }
                op.status = "ok";
                op.doneAt = t;
                log.add(label(op) + " acknowledged at " + t + " ms.");
            }
            case READ -> send(t, m.to(), m.from(), MsgKind.RESP, m.op(), null, versionsOf(m.to()), 0);
            case RESP -> {
                Op op = op(m.op());
                if (op.status.equals("failed") || op.repairDone) {
                    return;
                }
                if (op.status.equals("ok")) {
                    if (!cfg.readRepair()) {
                        return;
                    }
                    op.responses.add(new Response(m.from(), m.versions()));
                    if (op.responses.size() == n) {
                        repair(op, t);
                    }
                    return;
                }
                op.responses.add(new Response(m.from(), m.versions()));
                if (op.responses.size() >= cfg.r()) {
                    complete(op, t);
                }
            }
            case REPAIR -> apply(m.to(), m.versions());
            case HINT -> {
                apply(m.to(), m.versions());
                send(t, m.to(), m.from(), MsgKind.HINT_ACK, 0, null, List.of(), m.hint());
            }
            case HINT_ACK -> node.hints.removeIf(h -> h.id == m.hint());
        }
    }

    private void complete(Op op, int t) {
        List<Version> result = merge(op.responses.subList(0, cfg.r()));
        op.status = "ok";
        op.doneAt = t;
        op.result = ids(result);
        op.expected = 0;
        for (Op o : ops) {
            if (o.spec.kind() == Kind.WRITE && o.status.equals("ok") && o.doneAt <= op.spec.time() && o.id() > op.expected) {
                op.expected = o.id();
            }
        }
        int newest = op.result.isEmpty() ? 0 : op.result.getLast();
        op.readClass = newest >= op.expected ? "fresh" : "stale";
        log.add(label(op) + " completed at " + t + " ms with " + op.result + ": " + op.readClass + " (latest acknowledged before it: w" + op.expected + ").");
        if (cfg.readRepair() && op.responses.size() == n) {
            repair(op, t);
        }
    }

    private void repair(Op op, int t) {
        op.repairDone = true;
        List<Version> merged = merge(op.responses);
        List<Integer> want = ids(merged);
        for (Response r : op.responses) {
            if (!ids(r.versions()).equals(want)) {
                send(t, op.spec.via(), r.from(), MsgKind.REPAIR, op.id(), null, List.copyOf(merged), 0);
            }
        }
    }

    private List<Integer> findLost() {
        List<Integer> lost = new ArrayList<>();
        if (cfg.mode() != Mode.LWW) {
            return lost;
        }
        List<Op> writes = ops.stream().filter(o -> o.spec.kind() == Kind.WRITE && o.ts != null).toList();
        for (Op w : writes) {
            if (!w.status.equals("ok")) {
                continue;
            }
            for (Op x : writes) {
                if (x.id() < w.id() && x.applied > 0 && x.ts > w.ts) {
                    w.lost = true;
                    lost.add(w.id());
                    log.add("Write " + w.id() + " (timestamp " + w.ts + ") was acknowledged but loses to the earlier write "
                            + x.id() + " (timestamp " + x.ts + ") under last-writer-wins.");
                    break;
                }
            }
        }
        return lost;
    }

    public List<String> nodeNames() {
        return List.copyOf(names);
    }
}
