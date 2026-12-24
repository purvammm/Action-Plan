import java.util.*;

// Prints one input for Dynamic Range Sum Queries. Arguments: mode n q seed.
// Half of the queries are updates "1 k u" with u in 1..10^9, half are sums "2 a b".
//   random: random sum ranges (about n / 3 long on average)
//   wide:   sum ranges start in the first tenth and end in the last tenth, so a scan of each
//           range touches about 0.9 n values; sums reach about 1.8 * 10^14
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), q = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(q).append('\n');
        for (int i = 0; i < n; i++) sb.append(1 + rnd.nextInt(1_000_000_000)).append(i + 1 < n ? ' ' : '\n');
        for (int j = 0; j < q; j++) {
            if (rnd.nextBoolean()) {
                sb.append("1 ").append(1 + rnd.nextInt(n)).append(' ').append(1 + rnd.nextInt(1_000_000_000)).append('\n');
                continue;
            }
            int a, b;
            switch (mode) {
                case "random" -> { a = 1 + rnd.nextInt(n); b = 1 + rnd.nextInt(n); if (a > b) { int t = a; a = b; b = t; } }
                case "wide" -> { a = 1 + rnd.nextInt(Math.max(1, n / 10)); b = n - rnd.nextInt(Math.max(1, n / 10)); }
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            }
            sb.append("2 ").append(a).append(' ').append(b).append('\n');
        }
        System.out.print(sb);
    }
}
