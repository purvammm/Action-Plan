import java.util.*;

// Prints one input for Fare War. Arguments: mode n seed.
//   random:      values in [-10^9, 10^9]
//   big:         every value is 10^9
//   alternating: 10^9, -10^9, 10^9, -10^9, ...
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]);
        Random rnd = new Random(Long.parseLong(args[2]));
        StringBuilder sb = new StringBuilder();
        sb.append(n).append('\n');
        for (int i = 0; i < n; i++) {
            int x = switch (mode) {
                case "random" -> rnd.nextInt(2_000_000_001) - 1_000_000_000;
                case "big" -> 1_000_000_000;
                case "alternating" -> i % 2 == 0 ? 1_000_000_000 : -1_000_000_000;
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            };
            sb.append(x).append(i + 1 < n ? ' ' : '\n');
        }
        System.out.print(sb);
    }
}
