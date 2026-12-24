import java.util.*;

// Prints one input for Vacation. Arguments: mode n seed.
//   random: every happiness value from 1 to 10^4
//   max:    every value 10^4, so the answer is n * 10^4 = 10^9 for n = 10^5, the largest possible
//   lure:   each day one activity is clearly the best, and often the same one as the day before,
//           so the plan must keep deciding which day gives it up
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]);
        Random rnd = new Random(Long.parseLong(args[2]));
        StringBuilder sb = new StringBuilder();
        sb.append(n).append('\n');
        int favourite = 0;
        for (int i = 0; i < n; i++) {
            int[] g = new int[3];
            switch (mode) {
                case "random" -> { for (int k = 0; k < 3; k++) g[k] = 1 + rnd.nextInt(10_000); }
                case "max" -> Arrays.fill(g, 10_000);
                case "lure" -> {
                    if (rnd.nextInt(4) == 0) favourite = rnd.nextInt(3);
                    for (int k = 0; k < 3; k++) g[k] = 1 + rnd.nextInt(3_000);
                    g[favourite] = 7_000 + rnd.nextInt(3_001);
                }
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            }
            sb.append(g[0]).append(' ').append(g[1]).append(' ').append(g[2]).append('\n');
        }
        System.out.print(sb);
    }
}
