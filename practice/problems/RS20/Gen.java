import java.util.*;

// Prints one input for Crew Depots. Arguments: mode n totalStops seed.
//   random: every train stops at about totalStops / n stations drawn from a pool of 3n random codes
//   hub:    every train stops at station 777777777 and at stations of its own
//   chain:  train i stops at station c(i), at c(i + 1) and at stations of its own, so all trains
//           form one long chain; the train order in the input is shuffled
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), total = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        int per = total / n;
        List<int[]> trains = new ArrayList<>();
        Set<Integer> usedCodes = new HashSet<>();
        switch (mode) {
            case "random" -> {
                int[] pool = new int[3 * n];
                for (int i = 0; i < pool.length; ) { int c = 1 + rnd.nextInt(1_000_000_000); if (usedCodes.add(c)) pool[i++] = c; }
                for (int t = 0; t < n; t++) {
                    Set<Integer> mine = new LinkedHashSet<>();
                    while (mine.size() < per) mine.add(pool[rnd.nextInt(pool.length)]);
                    trains.add(mine.stream().mapToInt(Integer::intValue).toArray());
                }
            }
            case "hub" -> {
                usedCodes.add(777_777_777);
                for (int t = 0; t < n; t++) {
                    int[] stops = new int[per];
                    stops[0] = 777_777_777;
                    for (int j = 1; j < per; j++) stops[j] = freshCode(usedCodes, rnd);
                    shuffle(stops, rnd);
                    trains.add(stops);
                }
            }
            case "chain" -> {
                int[] link = new int[n + 1];
                for (int i = 0; i <= n; i++) link[i] = freshCode(usedCodes, rnd);
                for (int t = 0; t < n; t++) {
                    int[] stops = new int[per];
                    stops[0] = link[t];
                    stops[1] = link[t + 1];
                    for (int j = 2; j < per; j++) stops[j] = freshCode(usedCodes, rnd);
                    shuffle(stops, rnd);
                    trains.add(stops);
                }
                Collections.shuffle(trains, rnd);
            }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append('\n');
        for (int[] stops : trains) {
            sb.append(stops.length);
            for (int s : stops) sb.append(' ').append(s);
            sb.append('\n');
        }
        System.out.print(sb);
    }

    static int freshCode(Set<Integer> used, Random rnd) {
        while (true) { int c = 1 + rnd.nextInt(1_000_000_000); if (used.add(c)) return c; }
    }

    static void shuffle(int[] a, Random rnd) {
        for (int i = a.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = a[i]; a[i] = a[j]; a[j] = t; }
    }
}
