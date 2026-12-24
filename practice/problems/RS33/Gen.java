import java.util.*;

// Prints one input for Peak Hour. Arguments: mode n seed.
//   random: for each passenger two random minutes in [0, 10^6], the smaller one first
//   full:   every passenger stays from minute 0 to minute 10^6
//   short:  stays of 1 to 30 minutes starting anywhere in [0, 999 970], so many minutes tie
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]);
        Random rnd = new Random(Long.parseLong(args[2]));
        StringBuilder sb = new StringBuilder();
        sb.append(n).append('\n');
        for (int i = 0; i < n; i++) {
            int a, b;
            switch (mode) {
                case "random" -> { int x = rnd.nextInt(1_000_001), y = rnd.nextInt(1_000_001); a = Math.min(x, y); b = Math.max(x, y); }
                case "full" -> { a = 0; b = 1_000_000; }
                case "short" -> { a = rnd.nextInt(999_971); b = a + rnd.nextInt(30); }
                default -> throw new IllegalArgumentException("unknown mode " + mode);
            }
            sb.append(a).append(' ').append(b).append('\n');
        }
        System.out.print(sb);
    }
}
