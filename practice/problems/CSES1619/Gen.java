import java.util.*;

// Prints one input for Restaurant Customers. Arguments: mode n seed. All 2n times are distinct.
//   random: 2n distinct random times in [1, 10^9], paired up at random
//   nested: customer i arrives at i and leaves at 10^9 - i, so all n are inside together
//   chain:  customer i arrives at 2i - 1 and leaves at 2i + 2, so only neighbours meet (answer 2)
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]);
        Random rnd = new Random(Long.parseLong(args[2]));
        int[][] stays = new int[n][];
        switch (mode) {
            case "random" -> {
                Set<Integer> seen = new HashSet<>();
                List<Integer> times = new ArrayList<>();
                while (times.size() < 2 * n) {
                    int t = 1 + rnd.nextInt(1_000_000_000);
                    if (seen.add(t)) times.add(t);
                }
                for (int i = 0; i < n; i++) {
                    int a = times.get(2 * i), b = times.get(2 * i + 1);
                    stays[i] = new int[]{Math.min(a, b), Math.max(a, b)};
                }
            }
            case "nested" -> { for (int i = 1; i <= n; i++) stays[i - 1] = new int[]{i, 1_000_000_000 - i}; }
            case "chain" -> { for (int i = 1; i <= n; i++) stays[i - 1] = new int[]{2 * i - 1, 2 * i + 2}; }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        for (int i = n - 1; i > 0; i--) { int k = rnd.nextInt(i + 1); int[] t = stays[i]; stays[i] = stays[k]; stays[k] = t; }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append('\n');
        for (int[] s : stays) sb.append(s[0]).append(' ').append(s[1]).append('\n');
        System.out.print(sb);
    }
}
