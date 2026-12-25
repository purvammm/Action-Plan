import java.util.Arrays;
import java.util.PriorityQueue;
import java.util.SplittableRandom;

/**
 * Gossip membership in SangamKV, simulated.
 *
 * Part 1: a membership change (a node joins, a node is removed) starts at one node. Every second each node
 * exchanges what it knows with one random peer (push-pull). How many rounds until every node knows?
 *
 * Part 2: heartbeats travel by the same gossip. Each node keeps the gaps between fresh heartbeats it hears
 * from a peer and computes phi = (time since the last one) / (mean gap × ln 10), the accrual failure
 * detector's formula as Cassandra implements it; above the threshold 8 it convicts the peer as down.
 */
public class Gossip {
    static final double THRESHOLD = 8.0;

    public static void main(String[] args) {
        System.out.println("Part 1: push-pull gossip, one exchange per node per second (200 seeded runs each)");
        System.out.println("   nodes  log2(nodes)  rounds until every node knows: mean  worst");
        for (int n : new int[] {27, 270, 2_700, 27_000}) {
            SplittableRandom rnd = new SplittableRandom(n);
            int runs = 200, worst = 0;
            long total = 0;
            for (int run = 0; run < runs; run++) {
                int r = spread(n, rnd);
                total += r;
                worst = Math.max(worst, r);
            }
            System.out.printf("%,8d  %11.1f  %37.1f  %5d%n", n, Math.log(n) / Math.log(2), (double) total / runs, worst);
        }
        System.out.println();
        detect(27, 600.0);
    }

    /** Rounds until all n nodes know a fact that node 0 learnt at round 0. */
    static int spread(int n, SplittableRandom rnd) {
        boolean[] knows = new boolean[n];
        knows[0] = true;
        int informed = 1, rounds = 0;
        while (informed < n) {
            boolean[] next = knows.clone();                   // exchanges use what each node knew at the round's start
            for (int i = 0; i < n; i++) {
                int j = rnd.nextInt(n - 1);
                if (j >= i) {
                    j++;                                      // a random peer other than i
                }
                if (knows[i] || knows[j]) {
                    next[i] = next[j] = true;                 // push and pull: both end up knowing
                }
            }
            informed = 0;
            for (boolean k : next) {
                informed += k ? 1 : 0;
            }
            knows = next;
            rounds++;
        }
        return rounds;
    }

    /** Node 0 ("c4") stops at stopAt seconds; when does each other node convict it? */
    static void detect(int n, double stopAt) {
        SplittableRandom rnd = new SplittableRandom(7);
        long[][] seen = new long[n][n];                       // seen[i][x]: newest heartbeat version of x known at i
        double[] last = new double[n];                        // when node i last heard a fresher heartbeat of node 0
        double[] sum = new double[n];
        int[] gaps = new int[n];
        PriorityQueue<double[]> ticks = new PriorityQueue<>((a, b) -> Double.compare(a[0], b[0]));
        for (int i = 0; i < n; i++) {
            ticks.add(new double[] {rnd.nextDouble(), i});    // each node's gossip timer starts at a random offset
        }
        while (!ticks.isEmpty() && ticks.peek()[0] < stopAt + 60) {
            double[] tick = ticks.poll();
            double t = tick[0];
            int i = (int) tick[1];
            ticks.add(new double[] {t + 1.0, i});             // gossip again in one second
            if (i == 0 && t >= stopAt) {
                continue;                                     // the crashed node is silent
            }
            seen[i][i]++;                                     // a node bumps its own heartbeat every round
            int j = rnd.nextInt(n - 1);
            if (j >= i) {
                j++;
            }
            if (j == 0 && t >= stopAt) {
                continue;                                     // a message to the crashed node gets no answer
            }
            for (int x = 0; x < n; x++) {                     // push-pull: both keep the newer version
                long v = Math.max(seen[i][x], seen[j][x]);
                for (int y : new int[] {i, j}) {
                    if (x == 0 && y != 0 && v > seen[y][0]) {
                        if (last[y] > 0 && t - last[y] <= 2.0) {   // gaps over 2 s are ignored, as in Cassandra
                            sum[y] += t - last[y];
                            gaps[y]++;
                        }
                        last[y] = t;
                    }
                    seen[y][x] = Math.max(seen[y][x], v);
                }
            }
        }
        double[] convict = new double[n - 1];
        double meanGap = 0;
        for (int y = 1; y < n; y++) {
            double mean = sum[y] / gaps[y];
            meanGap += mean / (n - 1);
            convict[y - 1] = last[y] + THRESHOLD * Math.log(10) * mean - stopAt;   // phi grows linearly after the last heartbeat
        }
        Arrays.sort(convict);
        double avg = Arrays.stream(convict).average().orElse(0);
        System.out.printf("Part 2: failure detection on %d nodes (phi accrual, threshold %.0f)%n", n, THRESHOLD);
        System.out.printf("  mean gap between fresh heartbeats of node 0 at the other nodes: %.2f s%n", meanGap);
        System.out.printf("  phi reaches %.0f when the silence is %.1f x the mean gap (%.0f x ln 10)%n", THRESHOLD, THRESHOLD * Math.log(10), THRESHOLD);
        System.out.printf("  node 0 stops at t = %.0f s; the other %d nodes convict it %.1f s to %.1f s later (mean %.1f s)%n",
                stopAt, n - 1, convict[0], convict[convict.length - 1], avg);
    }
}
