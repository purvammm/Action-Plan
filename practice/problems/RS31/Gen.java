import java.util.*;

// Prints one input for Ticket Window Queue. Arguments: mode n total seed; the tickets add up to at
// most total.
//   random: each passenger wants 1 to 19 tickets (about 10 on average), trimmed to fit the total
//   giant:  the passenger in the middle wants 10^6 tickets and everybody else 1 to 5, so the
//           window stays open for well over 10^6 minutes while the others leave early
//   even:   every passenger wants total / n tickets
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]);
        long total = Long.parseLong(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        int[] t = new int[n];
        switch (mode) {
            case "random" -> {
                long sum = 0;
                for (int i = 0; i < n; i++) { t[i] = 1 + rnd.nextInt(19); sum += t[i]; }
                for (int i = 0; sum > total; i = (i + 1) % n) if (t[i] > 1) { t[i]--; sum--; }
            }
            case "giant" -> {
                for (int i = 0; i < n; i++) t[i] = 1 + rnd.nextInt(5);
                t[n / 2] = 1_000_000;
            }
            case "even" -> Arrays.fill(t, (int) (total / n));
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append('\n');
        for (int i = 0; i < n; i++) sb.append(t[i]).append(i + 1 < n ? ' ' : '\n');
        System.out.print(sb);
    }
}
