// Loads a 2-million-entry fantasy contest into one Valkey sorted set, applies one ball and measures
// what the live leaderboard needs: memory, the update rate, and the cost of rank and neighbour reads.
// Run: java RankAtScale.java   (Valkey.java, the RESP client, sits in the same folder; VALKEY_HOST and
// VALKEY_PORT choose the server, default localhost:6379)
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;

public class RankAtScale {
    static final int ENTRIES = 2_000_000, CRICKETERS = 22, BATCH = 1_000, IN_FLIGHT = 50, SAMPLES = 20_000;
    static final long SLOT = 1L << 22;   // composite score = half-points × 2^22 + (2^22 − 1 − entry number)
    static final String KEY = "board:{c42}";

    public static void main(String[] args) throws Exception {
        var rnd = new Random(42);
        double[] pop = new double[CRICKETERS];   // how strongly players pick each cricketer
        int[] pts = new int[CRICKETERS];         // fantasy points after 14 overs
        for (int c = 0; c < CRICKETERS; c++) { pop[c] = 0.2 + 0.8 * StrictMath.pow(rnd.nextDouble(), 2); pts[c] = (int) (StrictMath.pow(rnd.nextDouble(), 2) * 90); }
        pop[0] = 1.0; pts[0] = 38;               // cricketer 0: the in-form opener, on strike
        int[] picks = new int[ENTRIES];          // bit c set: cricketer c is in the team
        byte[] cap = new byte[ENTRIES], vice = new byte[ENTRIES];
        double[] key = new double[CRICKETERS];
        Integer[] order = new Integer[CRICKETERS];
        for (int e = 0; e < ENTRIES; e++) {      // a weighted choice of 11 (Efraimidis–Spirakis keys)
            for (int c = 0; c < CRICKETERS; c++) { key[c] = StrictMath.pow(rnd.nextDouble(), 1 / pop[c]); order[c] = c; }
            Arrays.sort(order, (a, b) -> Double.compare(key[b], key[a]));
            for (int k = 0; k < 11; k++) picks[e] |= 1 << order[k];
            cap[e] = (byte) (int) order[0]; vice[e] = (byte) (int) order[1];
        }
        int[] half = new int[ENTRIES];           // points × 2, so the vice-captain's 1.5× stays whole
        var ties = new HashMap<Integer, Integer>();
        for (int e = 0; e < ENTRIES; e++) ties.merge(half[e] = score(picks[e], cap[e], vice[e], pts), 1, Integer::sum);
        var big = Collections.max(ties.entrySet(), Map.Entry.comparingByValue());
        System.out.printf("Seeded contest: %,d entries, 11 of 22 cricketers each, captain 2x, vice-captain 1.5x%n", ENTRIES);
        System.out.printf("Ties: only %,d distinct scores; %,d entries share the most common one (%.1f points)%n", ties.size(), big.getValue(), big.getKey() / 2.0);

        try (var v = Valkey.connect()) {
            v.call("DEL", KEY);
            long t0 = System.nanoTime();
            zadd(v, half, null);
            double s = secs(t0);
            System.out.printf("%nLoaded the board: %,d members in %.2f s, %.2f million a second (%,d members per ZADD, %d commands in flight)%n", ENTRIES, s, ENTRIES / s / 1e6, BATCH, IN_FLIGHT);
            long bytes = (Long) v.call("MEMORY", "USAGE", KEY, "SAMPLES", "0");
            System.out.printf("Memory: %,d bytes, %.0f bytes per member (OBJECT ENCODING: %s)%n", bytes, (double) bytes / ENTRIES, v.call("OBJECT", "ENCODING", KEY));

            pts[0] += 5;                         // ball 14.3: the opener hits a four (4 runs + 1 bonus)
            boolean[] changed = new boolean[ENTRIES];
            int n = 0;
            for (int e = 0; e < ENTRIES; e++) if ((picks[e] & 1) != 0) { half[e] = score(picks[e], cap[e], vice[e], pts); changed[e] = true; n++; }
            v.call("CONFIG", "RESETSTAT");
            t0 = System.nanoTime();
            zadd(v, half, changed);
            s = secs(t0);
            System.out.printf("%nOne ball: the opener, in %.0f%% of teams, hits a four, so %,d entries change score%n", 100.0 * n / ENTRIES, n);
            System.out.printf("  pipelined: %.2f s end to end, %.2f million a second; Valkey CPU %.2f µs per member%n", s, n / s / 1e6, v.usecPerCall("zadd") / BATCH);
            t0 = System.nanoTime();
            for (int i = 0; i < SAMPLES; i++) v.call("ZADD", KEY, Long.toString(composite(half, i)), "e" + i);
            double rtt = secs(t0) / SAMPLES;
            System.out.printf("  one ZADD per member: %.0f µs a round trip here, so %.1f s for the same ball%n", rtt * 1e6, rtt * n);

            System.out.printf("%nReads, %,d random entries each (round trips from this program, and Valkey's own CPU time):%n", SAMPLES);
            int[] who = new int[SAMPLES];
            long[] pos = new long[SAMPLES];
            for (int i = 0; i < SAMPLES; i++) who[i] = rnd.nextInt(ENTRIES);
            String[] names = { "ZREVRANK: position", "ZCOUNT: entries ahead", "ZREVRANGE ±5: neighbours", "ZREVRANGE 0 99: top 100" };
            for (int q = 0; q < 4; q++) {
                long[] t = new long[SAMPLES];
                v.call("CONFIG", "RESETSTAT");
                for (int i = 0; i < SAMPLES; i++) {
                    int e = who[i];
                    long a = System.nanoTime();
                    switch (q) {
                        case 0 -> pos[i] = (Long) v.call("ZREVRANK", KEY, "e" + e);
                        case 1 -> v.call("ZCOUNT", KEY, Long.toString((half[e] + 1L) * SLOT), "+inf");
                        case 2 -> v.call("ZREVRANGE", KEY, Long.toString(Math.max(0, pos[i] - 5)), Long.toString(pos[i] + 5), "WITHSCORES");
                        default -> v.call("ZREVRANGE", KEY, "0", "99", "WITHSCORES");
                    }
                    t[i] = System.nanoTime() - a;
                }
                Arrays.sort(t);
                System.out.printf("  %-26s p50 %d µs, p99 %d µs; Valkey CPU %.2f µs a call%n", names[q], t[SAMPLES / 2] / 1000, t[SAMPLES * 99 / 100] / 1000, v.usecPerCall(q == 0 ? "zrevrank" : q == 1 ? "zcount" : "zrevrange"));
            }

            // A rank card is ZREVRANK … WITHSCORE (position and points) plus ZCOUNT (entries ahead); 32 clients for 3 s.
            var cards = new AtomicLong();
            long end = System.nanoTime() + 3_000_000_000L;
            var clients = new ArrayList<Thread>();
            for (int c = 0; c < 32; c++) clients.add(Thread.ofVirtual().start(() -> {
                try (var w = Valkey.connect()) {
                    var r = new Random();
                    while (System.nanoTime() < end) {
                        int e = r.nextInt(ENTRIES);
                        w.call("ZREVRANK", KEY, "e" + e, "WITHSCORE");
                        w.call("ZCOUNT", KEY, Long.toString((half[e] + 1L) * SLOT), "+inf");
                        cards.incrementAndGet();
                    }
                } catch (IOException ex) { throw new UncheckedIOException(ex); }
            }));
            for (var c : clients) c.join();
            System.out.printf("  32 clients at once: %.1f thousand rank cards a second from this one Valkey process%n", cards.get() / 3.0 / 1000);

            int kavya = 1_234_567;               // rank = 1 + entries with more points; position breaks ties by entry number
            long p = (Long) v.call("ZREVRANK", KEY, "e" + kavya);
            long ahead = (Long) v.call("ZCOUNT", KEY, Long.toString((half[kavya] + 1L) * SLOT), "+inf");
            long tied = (Long) v.call("ZCOUNT", KEY, Long.toString(half[kavya] * SLOT), Long.toString((half[kavya] + 1L) * SLOT - 1));
            System.out.printf("%nKavya's entry e%d: %.1f points, rank %,d shared by %,d entries, listed at position %,d%n", kavya, half[kavya] / 2.0, ahead + 1, tied, p + 1);
        }
    }

    static int score(int picks, int cap, int vice, int[] pts) {
        int h = 0;
        for (int c = 0; c < CRICKETERS; c++) if ((picks & (1 << c)) != 0) h += pts[c] * (c == cap ? 4 : c == vice ? 3 : 2);
        return h;
    }

    static long composite(int[] half, int e) { return half[e] * SLOT + (SLOT - 1 - e); }

    // ZADD KEY score member … for every entry (or only the changed ones): BATCH members a command, IN_FLIGHT unanswered.
    static void zadd(Valkey v, int[] half, boolean[] only) throws IOException {
        var cmd = new ArrayList<String>();
        int pending = 0;
        for (int e = 0; e <= half.length; e++) {
            boolean last = e == half.length;
            if (!last && (only == null || only[e])) {
                if (cmd.isEmpty()) { cmd.add("ZADD"); cmd.add(KEY); }
                cmd.add(Long.toString(composite(half, e)));
                cmd.add("e" + e);
            }
            if (cmd.size() == 2 + 2 * BATCH || (last && !cmd.isEmpty())) { v.send(cmd); cmd.clear(); pending++; }
            if (pending == IN_FLIGHT || last) for (; pending > 0; pending--) v.read();
        }
    }

    static double secs(long t0) { return (System.nanoTime() - t0) / 1e9; }
}
