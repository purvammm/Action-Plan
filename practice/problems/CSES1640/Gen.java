import java.util.*;

// Prints one input for Sum of Two Values. Arguments: mode n seed.
// No mode contains a valid pair, so IMPOSSIBLE is the only correct output: performance outputs are
// compared by a hash of the reference output, and a real pair could be printed in either order.
//   parity: n distinct even values and an odd x, so every sum of two values is even
//   half:   x = 10^9 and n distinct values in [1, 5*10^8] with 5*10^8 exactly once; two values can
//           reach x only as 5*10^8 + 5*10^8, which would use the same position twice
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]);
        Random rnd = new Random(Long.parseLong(args[2]));
        Set<Integer> seen = new HashSet<>();
        List<Integer> values = new ArrayList<>();
        int x;
        switch (mode) {
            case "parity" -> {
                x = 2 * rnd.nextInt(500_000_000) + 1;
                while (values.size() < n) {
                    int v = 2 * (1 + rnd.nextInt(500_000_000));
                    if (seen.add(v)) values.add(v);
                }
            }
            case "half" -> {
                x = 1_000_000_000;
                seen.add(500_000_000);
                while (values.size() < n - 1) {
                    int v = 1 + rnd.nextInt(499_999_999);
                    if (seen.add(v)) values.add(v);
                }
                values.add(rnd.nextInt(n), 500_000_000);
            }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(x).append('\n');
        for (int i = 0; i < n; i++) sb.append(values.get(i)).append(i + 1 < n ? ' ' : '\n');
        System.out.print(sb);
    }
}
