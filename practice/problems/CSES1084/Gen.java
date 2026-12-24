import java.util.*;

// Prints one input for Apartments. Arguments: mode n m seed.
//   random: sizes in [1, 10^9] and k = 10^4, so most applicants have a few apartments in range
//   nofit:  every applicant wants more than 5*10^8, every apartment is smaller, k = 0: answer 0
//   dense:  sizes in [1, 1000] and k = 0: many equal sizes on both sides
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), m = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        int[] want = new int[n], size = new int[m];
        int k;
        switch (mode) {
            case "random" -> { k = 10_000; fill(want, 1, 1_000_000_000, rnd); fill(size, 1, 1_000_000_000, rnd); }
            case "nofit" -> { k = 0; fill(want, 500_000_001, 1_000_000_000, rnd); fill(size, 1, 499_999_999, rnd); }
            case "dense" -> { k = 0; fill(want, 1, 1000, rnd); fill(size, 1, 1000, rnd); }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(m).append(' ').append(k).append('\n');
        for (int i = 0; i < n; i++) sb.append(want[i]).append(i + 1 < n ? ' ' : '\n');
        for (int j = 0; j < m; j++) sb.append(size[j]).append(j + 1 < m ? ' ' : '\n');
        System.out.print(sb);
    }

    static void fill(int[] x, int lo, int hi, Random rnd) {
        for (int i = 0; i < x.length; i++) x[i] = lo + rnd.nextInt(hi - lo + 1);
    }
}
