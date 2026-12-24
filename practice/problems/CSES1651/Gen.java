import java.util.*;

// Prints one input for Range Update Queries. Arguments: mode n q seed.
// Half of the queries are updates "1 a b u" with u in 1..10^9, half are "2 k".
//   random: update ranges are random (about n / 3 long on average)
//   long:   update ranges start in the first tenth and end in the last tenth, so applying an update
//           position by position touches about 0.9 n positions; totals reach about 10^14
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
                int a, b;
                switch (mode) {
                    case "random" -> { a = 1 + rnd.nextInt(n); b = 1 + rnd.nextInt(n); if (a > b) { int t = a; a = b; b = t; } }
                    case "long" -> { a = 1 + rnd.nextInt(Math.max(1, n / 10)); b = n - rnd.nextInt(Math.max(1, n / 10)); }
                    default -> throw new IllegalArgumentException("unknown mode " + mode);
                }
                sb.append("1 ").append(a).append(' ').append(b).append(' ').append(1 + rnd.nextInt(1_000_000_000)).append('\n');
            } else sb.append("2 ").append(1 + rnd.nextInt(n)).append('\n');
        }
        System.out.print(sb);
    }
}
