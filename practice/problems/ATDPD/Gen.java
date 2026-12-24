import java.util.*;

// Prints one input for Knapsack 1. Arguments: mode n capacity seed.
//   random: weights from 1 to the capacity, values from 1 to 10^9
//   light:  weights from 1 to capacity / n, so every item fits and the answer is the sum of all
//           values, near 10^11 (far beyond an int)
//   close:  weights near capacity / 10 and values near 10^9, so the best choice differs from the
//           items with the best value per unit of weight by small margins
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), capacity = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(capacity).append('\n');
        for (int i = 0; i < n; i++) {
            int w, v;
            switch (mode) {
                case "random" -> { w = 1 + rnd.nextInt(capacity); v = 1 + rnd.nextInt(1_000_000_000); }
                case "light" -> { w = 1 + rnd.nextInt(capacity / n); v = 900_000_000 + rnd.nextInt(100_000_001); }
                case "close" -> { w = capacity / 10 - 500 + rnd.nextInt(1_001); v = 990_000_000 + rnd.nextInt(10_000_001); }
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            }
            sb.append(w).append(' ').append(v).append('\n');
        }
        System.out.print(sb);
    }
}
