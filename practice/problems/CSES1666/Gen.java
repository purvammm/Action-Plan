import java.util.*;

// Prints one input for Building Roads. Arguments: mode n m seed. Every mode prints a network that
// is already connected, so 0 is the only correct output: performance outputs are compared by a hash
// of the reference output, and any non-zero answer could list its new roads in many valid ways.
//   random: a random spanning tree plus random extra roads (no repeats, no loops), m roads in all
//   chain:  roads (i + 1, i) for i = 1..n-1, then (1, j) for j = 3, 4, ...; a union-find without path
//           compression or union by size grows one long path here and walks all of it on each find
//   path:   a single path through all n cities in a random order (m = n - 1 roads)
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), m = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        List<int[]> roads = new ArrayList<>();
        Set<Long> used = new HashSet<>();
        switch (mode) {
            case "random" -> {
                int[] order = shuffled(n, rnd);
                for (int i = 1; i < n; i++) add(roads, used, order[rnd.nextInt(i)], order[i]);
                while (roads.size() < m) {
                    int a = 1 + rnd.nextInt(n), b = 1 + rnd.nextInt(n);
                    if (a != b) add(roads, used, a, b);
                }
                Collections.shuffle(roads, rnd);
            }
            case "chain" -> {
                for (int i = 1; i < n; i++) add(roads, used, i + 1, i);
                for (int j = 3; j <= n && roads.size() < m; j++) add(roads, used, 1, j);
            }
            case "path" -> {
                int[] order = shuffled(n, rnd);
                for (int i = 1; i < n; i++) add(roads, used, order[i - 1], order[i]);
            }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(roads.size()).append('\n');
        for (int[] r : roads) sb.append(r[0]).append(' ').append(r[1]).append('\n');
        System.out.print(sb);
    }

    static int[] shuffled(int n, Random rnd) {
        int[] a = new int[n];
        for (int i = 0; i < n; i++) a[i] = i + 1;
        for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }

    // Adds the road a-b unless the same pair is already there, in either direction.
    static void add(List<int[]> roads, Set<Long> used, int a, int b) {
        long key = (long) Math.min(a, b) * 1_000_003L + Math.max(a, b);
        if (used.add(key)) roads.add(new int[]{a, b});
    }
}
