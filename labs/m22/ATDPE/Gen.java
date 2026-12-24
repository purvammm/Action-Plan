import java.util.*;

// Prints one input for Knapsack 2. Arguments: mode n capacity seed.
//   light:    weights from 1 to 10^4, so every item fits and the answer is the sum of all values
//   random:   weights from 1 to the capacity, values from 1 to 10^3
//   maxvalue: every value 10^3 (the largest value table, 10^5 + 1 entries), weights from 1 to the capacity
// The course keeps the capacity at 10^8 or below in every test, so that a table indexed by weight
// (8 bytes per unit of capacity) needs at most 800 MB and fails on time, instead of asking the
// machine for 8 GB at the official limit of 10^9.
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
                case "light" -> { w = 1 + rnd.nextInt(10_000); v = 1 + rnd.nextInt(1_000); }
                case "random" -> { w = 1 + rnd.nextInt(capacity); v = 1 + rnd.nextInt(1_000); }
                case "maxvalue" -> { w = 1 + rnd.nextInt(capacity); v = 1_000; }
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            }
            sb.append(w).append(' ').append(v).append('\n');
        }
        System.out.print(sb);
    }
}
