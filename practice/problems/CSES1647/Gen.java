import java.util.*;

// Prints one input for Static Range Minimum Queries. Arguments: mode n q seed.
//   random: values 1..10^9 and random ranges (about n / 3 long on average)
//   long:   values 1..10^9 and ranges that start in the first tenth and end in the last tenth,
//           so a scan of every range touches about 0.9 n values per query
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), q = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(q).append('\n');
        for (int i = 0; i < n; i++) sb.append(1 + rnd.nextInt(1_000_000_000)).append(i + 1 < n ? ' ' : '\n');
        for (int j = 0; j < q; j++) {
            int a, b;
            switch (mode) {
                case "random" -> { a = 1 + rnd.nextInt(n); b = 1 + rnd.nextInt(n); if (a > b) { int t = a; a = b; b = t; } }
                case "long" -> { a = 1 + rnd.nextInt(Math.max(1, n / 10)); b = n - rnd.nextInt(Math.max(1, n / 10)); }
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            }
            sb.append(a).append(' ').append(b).append('\n');
        }
        System.out.print(sb);
    }
}
