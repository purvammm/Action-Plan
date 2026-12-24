import java.util.*;

/**
 * RouteWork · module 20 lab. Four ways to compute the cheapest fare from city 0 to every city of a
 * one-way Rail Saathi network, run on three networks of the same size. For each method it counts
 * the work (queue polls or Bellman-Ford rounds, and edge scans: how many times a flight is looked
 * at) and times it, then checks that all four found the same distances.
 *
 *   lazy + skip     Dijkstra, PriorityQueue with lazy deletion; stale entries are skipped
 *   lazy, no skip   the same without the line "if (d > dist[u]) continue;"
 *   TreeSet         Dijkstra with a TreeSet as an updatable queue: remove the old entry, add the new
 *   Bellman-Ford    rounds over every flight until a round changes nothing
 *
 * Networks (fares are positive, every city is reachable from city 0):
 *   random  a random tree from city 0 plus random flights, fares 1 to 10^9
 *   chain   flights i -> i + 1 of 10^9 plus flights that only go backwards, all shuffled
 *   hub     5% of the cities each offer the hub a cheaper fare than the one before, and the hub
 *           has most of the flights out of it
 *
 * Run: java --source 21 RouteWork.java            (n = 20000 cities, 3n flights, seed 20)
 *      java --source 21 RouteWork.java 40000 7    (another size and seed)
 * The counts depend only on n and the seed; the times depend on your machine.
 */
public class RouteWork {
    record Net(String name, int n, int[][] flights) {}
    record Run(long[] dist, long polls, long scans) {}

    public static void main(String[] args) {
        int n = args.length > 0 ? Integer.parseInt(args[0]) : 20_000;
        long seed = args.length > 1 ? Long.parseLong(args[1]) : 20;
        List<Net> nets = List.of(random(n, 3 * n, new Random(seed)), chain(n, 3 * n, new Random(seed)), hub(n, 3 * n, new Random(seed)));
        warmUp();                                               // let the JIT compile the four methods first
        System.out.printf("Cheapest fares from city 0: n = %d cities, m = %d flights, seed %d%n", n, 3 * n, seed);
        System.out.printf("%-8s %-14s %12s %14s %9s%n", "network", "method", "polls/rounds", "edge scans", "ms");
        boolean allAgree = true;
        for (Net net : nets) {
            List<List<int[]>> out = adjacency(net);
            long[] first = null;
            for (String method : List.of("lazy + skip", "lazy, no skip", "TreeSet", "Bellman-Ford")) {
                long t0 = System.nanoTime();
                Run r = switch (method) {
                    case "lazy + skip" -> lazy(out, true);
                    case "lazy, no skip" -> lazy(out, false);
                    case "TreeSet" -> treeSet(out);
                    default -> bellmanFord(net);
                };
                long ms = (System.nanoTime() - t0) / 1_000_000;
                System.out.printf("%-8s %-14s %12d %14d %9d%n", net.name(), method, r.polls(), r.scans(), ms);
                if (first == null) first = r.dist();
                else allAgree &= Arrays.equals(first, r.dist());
            }
        }
        System.out.println(allAgree ? "All four methods found the same distances on every network." : "MISMATCH: the methods disagree.");
    }

    /** Runs every method on small networks once, so the timed runs below measure compiled code. */
    static void warmUp() {
        for (Net net : List.of(random(2000, 6000, new Random(1)), chain(500, 1500, new Random(1)), hub(2000, 6000, new Random(1)))) {
            List<List<int[]>> out = adjacency(net);
            lazy(out, true); lazy(out, false); treeSet(out); bellmanFord(net);
        }
    }

    // ---------------------------------------------------------------- the four methods
    static Run lazy(List<List<int[]>> out, boolean skipStale) {
        long[] dist = new long[out.size()];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[0] = 0;
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(e -> e[0]));
        pq.add(new long[]{0, 0});
        long polls = 0, scans = 0;
        while (!pq.isEmpty()) {
            long[] top = pq.poll();
            polls++;
            long d = top[0];
            int u = (int) top[1];
            if (skipStale && d > dist[u]) continue;            // stale: a cheaper entry for u came out earlier
            for (int[] e : out.get(u)) {
                scans++;
                long nd = dist[u] + e[1];
                if (nd < dist[e[0]]) { dist[e[0]] = nd; pq.add(new long[]{nd, e[0]}); }
            }
        }
        return new Run(dist, polls, scans);
    }

    static Run treeSet(List<List<int[]>> out) {
        long[] dist = new long[out.size()];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[0] = 0;
        // entries {dist, city}; ties broken by city so that two cities with one fare are both kept
        TreeSet<long[]> queue = new TreeSet<>(Comparator.<long[]>comparingLong(e -> e[0]).thenComparingLong(e -> e[1]));
        queue.add(new long[]{0, 0});
        long polls = 0, scans = 0;
        while (!queue.isEmpty()) {
            long[] top = queue.pollFirst();
            polls++;
            int u = (int) top[1];
            for (int[] e : out.get(u)) {
                scans++;
                long nd = dist[u] + e[1];
                int v = e[0];
                if (nd < dist[v]) {
                    if (dist[v] != Long.MAX_VALUE) queue.remove(new long[]{dist[v], v});   // decrease-key: O(log n)
                    dist[v] = nd;
                    queue.add(new long[]{nd, v});
                }
            }
        }
        return new Run(dist, polls, scans);
    }

    static Run bellmanFord(Net net) {
        long[] dist = new long[net.n()];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[0] = 0;
        long rounds = 0, scans = 0;
        boolean changed = true;
        while (changed && rounds < net.n()) {               // at most n - 1 useful rounds without negative cycles
            changed = false;
            rounds++;
            for (int[] f : net.flights()) {
                scans++;
                if (dist[f[0]] != Long.MAX_VALUE && dist[f[0]] + f[2] < dist[f[1]]) { dist[f[1]] = dist[f[0]] + f[2]; changed = true; }
            }
        }
        return new Run(dist, rounds, scans);
    }

    // ---------------------------------------------------------------- the three networks
    static Net random(int n, int m, Random rnd) {
        List<int[]> f = new ArrayList<>();
        List<Integer> order = new ArrayList<>();
        for (int i = 1; i < n; i++) order.add(i);
        Collections.shuffle(order, rnd);
        order.add(0, 0);                                        // a random tree rooted at city 0
        for (int i = 1; i < n; i++) f.add(new int[]{order.get(rnd.nextInt(i)), order.get(i), 1 + rnd.nextInt(1_000_000_000)});
        while (f.size() < m) f.add(new int[]{rnd.nextInt(n), rnd.nextInt(n), 1 + rnd.nextInt(1_000_000_000)});
        Collections.shuffle(f, rnd);
        return new Net("random", n, f.toArray(int[][]::new));
    }

    static Net chain(int n, int m, Random rnd) {
        List<int[]> f = new ArrayList<>();
        for (int i = 0; i + 1 < n; i++) f.add(new int[]{i, i + 1, 1_000_000_000});
        while (f.size() < m) { int a = rnd.nextInt(n); f.add(new int[]{a, rnd.nextInt(a + 1), 1 + rnd.nextInt(1_000_000_000)}); }
        Collections.shuffle(f, rnd);
        return new Net("chain", n, f.toArray(int[][]::new));
    }

    static Net hub(int n, int m, Random rnd) {
        int k = n / 20, hub = k + 1, w = 3 * k + 10;
        List<int[]> f = new ArrayList<>();
        for (int i = 1; i <= k; i++) f.add(new int[]{0, i, i});                // feeder i costs i
        for (int i = 1; i <= k; i++) f.add(new int[]{i, hub, w - 2 * i});      // via feeder i the hub costs w - i
        for (int leaf = hub + 1; leaf < n; leaf++) f.add(new int[]{hub, leaf, 1});
        while (f.size() < m) f.add(new int[]{hub, hub + 1 + rnd.nextInt(n - hub - 1), 2});
        Collections.shuffle(f, rnd);
        return new Net("hub", n, f.toArray(int[][]::new));
    }

    static List<List<int[]>> adjacency(Net net) {
        List<List<int[]>> out = new ArrayList<>(net.n());
        for (int i = 0; i < net.n(); i++) out.add(new ArrayList<>());
        for (int[] f : net.flights()) out.get(f[0]).add(new int[]{f[1], f[2]});
        return out;
    }
}
