import java.util.*;

// Prints one input for Coach Parity. Arguments: mode n seed.
//   random: weights in [1, 10^9]: about n/3 of each remainder mod 3, n/2 of each parity
//   same:   every weight is 999 999 996, a multiple of 6: all n(n - 1)/2 pairs count for both tests
//   mixed:  half the weights leave remainder 1 mod 3 and half remainder 2, so (n/2)^2 = 10^10 pairs
//           are multiples of 3
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]);
        Random rnd = new Random(Long.parseLong(args[2]));
        int[] w = new int[n];
        for (int i = 0; i < n; i++) {
            w[i] = switch (mode) {
                case "random" -> 1 + rnd.nextInt(1_000_000_000);
                case "same" -> 999_999_996;
                case "mixed" -> 3 * rnd.nextInt(333_333_332) + (i % 2 == 0 ? 1 : 2);
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            };
        }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append('\n');
        for (int i = 0; i < n; i++) sb.append(w[i]).append(i + 1 < n ? ' ' : '\n');
        System.out.print(sb);
    }
}
