import java.util.*;

// Prints one input for Freight Loading. Arguments: mode n w seed.
//   random: parcels of 1 to 10^9 kilograms
//   skewed: parcels of 1 to 10 kilograms, except every 1000th parcel, which weighs 10^9
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), w = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(w).append('\n');
        for (int i = 0; i < n; i++) {
            int x = switch (mode) {
                case "random" -> 1 + rnd.nextInt(1_000_000_000);
                case "skewed" -> i % 1000 == 999 ? 1_000_000_000 : 1 + rnd.nextInt(10);
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            };
            sb.append(x).append(i + 1 < n ? ' ' : '\n');
        }
        System.out.print(sb);
    }
}
