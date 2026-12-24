import java.util.*;

// Lesson 2.2 · every subset of a small set as an int mask, the subsets of one mask, and XOR.
public class HaltSubsets {
    public static void main(String[] args) {
        // Extra halts Rail Saathi could add to a route, with the minutes each one costs.
        String[] halt = {"Anand", "Bharuch", "Valsad"};
        int[] minutes = {4, 6, 9};
        int n = halt.length, budget = 12;

        // mask runs through 0 .. 2^n - 1; bit i of mask is 1 exactly when halt i is chosen.
        int bestMask = 0, bestCount = -1;
        for (int mask = 0; mask < (1 << n); mask++) {
            int cost = 0;
            List<String> chosen = new ArrayList<>();
            for (int i = 0; i < n; i++) {
                if ((mask & (1 << i)) != 0) {
                    cost += minutes[i];
                    chosen.add(halt[i]);
                }
            }
            System.out.println(mask + " = " + Integer.toBinaryString(mask) + "  " + chosen + "  " + cost + " min");
            if (cost <= budget && Integer.bitCount(mask) > bestCount) {
                bestCount = Integer.bitCount(mask);
                bestMask = mask;
            }
        }
        System.out.println("most halts within " + budget + " min: mask " + Integer.toBinaryString(bestMask));

        // The subsets of one mask, largest first: sub = (sub - 1) & mask skips the bits not in mask.
        int mask = 0b1011;
        StringBuilder subs = new StringBuilder();
        for (int sub = mask; sub > 0; sub = (sub - 1) & mask) subs.append(Integer.toBinaryString(sub)).append(' ');
        System.out.println("subsets of 1011: " + subs + "0");

        // XOR: x ^ x == 0 and x ^ 0 == x, in any order.
        int[] coachIds = {4, 7, 4, 9, 7};
        int acc = 0;
        for (int id : coachIds) acc ^= id;
        System.out.println("4 ^ 7 ^ 4 ^ 9 ^ 7 = " + acc);
        int[] berth = {3, 8};
        int i = 0, j = 0;                     // the same index twice
        berth[i] ^= berth[j];
        berth[j] ^= berth[i];
        berth[i] ^= berth[j];
        System.out.println("XOR swap of an element with itself: " + Arrays.toString(berth));
    }
}
