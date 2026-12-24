import java.util.*;

// Prints one input for Shortest Routes I. Arguments: mode n m seed.
//   random: a random tree of flights from city 1 (so every city is reachable) plus random flights,
//           lengths 1..10^9
//   chain:  flights i -> i + 1 of length 10^9, plus flights that only go backwards; the distance to
//           city n is (n - 1) * 10^9, about 10^14
//   hub:    50 000 cities each offer the hub a better distance than the one before, and the hub has
//           about 10^5 outgoing flights; stale queue entries for the hub must be skipped, not expanded
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), m = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        List<long[]> flights = new ArrayList<>();
        switch (mode) {
            case "random" -> {
                int[] label = new int[n + 1];                    // a random order of the cities 2..n
                List<Integer> rest = new ArrayList<>();
                for (int i = 2; i <= n; i++) rest.add(i);
                Collections.shuffle(rest, rnd);
                label[1] = 1;
                for (int i = 2; i <= n; i++) label[i] = rest.get(i - 2);
                for (int i = 2; i <= n; i++) flights.add(new long[]{label[1 + rnd.nextInt(i - 1)], label[i], 1 + rnd.nextInt(1_000_000_000)});
                while (flights.size() < m) flights.add(new long[]{1 + rnd.nextInt(n), 1 + rnd.nextInt(n), 1 + rnd.nextInt(1_000_000_000)});
                Collections.shuffle(flights, rnd);
            }
            case "chain" -> {
                for (int i = 1; i < n; i++) flights.add(new long[]{i, i + 1, 1_000_000_000});
                while (flights.size() < m) {
                    int a = 1 + rnd.nextInt(n), b = 1 + rnd.nextInt(a);
                    flights.add(new long[]{a, b, 1 + rnd.nextInt(1_000_000_000)});
                }
                Collections.shuffle(flights, rnd);
            }
            case "hub" -> {
                int k = 50_000, hub = k + 2, w = 3 * k + 10;
                for (int i = 1; i <= k; i++) flights.add(new long[]{1, 1 + i, i});            // feeder 1 + i at distance i
                for (int i = 1; i <= k; i++) flights.add(new long[]{1 + i, hub, w - 2L * i});  // hub at distance w - i
                for (int leaf = hub + 1; leaf <= n; leaf++) flights.add(new long[]{hub, leaf, 1});
                while (flights.size() < m) flights.add(new long[]{hub, hub + 1 + rnd.nextInt(n - hub), 2});
            }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(flights.size()).append('\n');
        for (long[] f : flights) sb.append(f[0]).append(' ').append(f[1]).append(' ').append(f[2]).append('\n');
        System.out.print(sb);
    }
}
