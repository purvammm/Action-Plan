import java.util.*;

// Prints one input for Cycle Finding. Arguments: mode n m seed. Every mode has exactly one right
// output, because the course stores the expected output of performance tests as a hash.
//   chain:    a path 1 -> 2 -> ... -> n of length -10^9 edges listed backwards (so Bellman-Ford needs
//             about n rounds), plus random edges that only go forwards: no cycle at all, "NO"
//   loop:     the same, plus one edge from a middle node to itself of length -1: the only negative
//             cycle, printed as "x x"
//   balanced: random edges with lengths p(b) - p(a) + r for random p and r in 0..3, so every cycle
//             has length at least 0, and some have length exactly 0: "NO"
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), m = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        List<long[]> edges = new ArrayList<>();
        switch (mode) {
            case "chain", "loop" -> {
                for (int v = n - 1; v >= 1; v--) edges.add(new long[]{v, v + 1, -1_000_000_000});
                int extra = m - (n - 1) - (mode.equals("loop") ? 1 : 0);
                List<long[]> forward = new ArrayList<>();
                for (int i = 0; i < extra; i++) {
                    int a = 1 + rnd.nextInt(n - 1), b = a + 1 + rnd.nextInt(n - a);
                    forward.add(new long[]{a, b, rnd.nextInt(2_000_000_001) - 1_000_000_000});
                }
                edges.addAll(forward);
                if (mode.equals("loop")) {
                    int x = n / 2 + rnd.nextInt(n / 4);
                    edges.add(edges.size() / 2, new long[]{x, x, -1});
                }
            }
            case "balanced" -> {
                long[] p = new long[n + 1];
                for (int v = 1; v <= n; v++) p[v] = rnd.nextInt(400_000_001);
                for (int i = 0; i < m; i++) {
                    int a = 1 + rnd.nextInt(n), b = 1 + rnd.nextInt(n);
                    edges.add(new long[]{a, b, p[b] - p[a] + rnd.nextInt(4)});
                }
            }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(edges.size()).append('\n');
        for (long[] e : edges) sb.append(e[0]).append(' ').append(e[1]).append(' ').append(e[2]).append('\n');
        System.out.print(sb);
    }
}
