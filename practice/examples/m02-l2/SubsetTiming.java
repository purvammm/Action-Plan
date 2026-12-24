import java.util.*;

// Lesson 2.2 · timing the subset loop for n = 20 items: 2^20 masks, 20 bit tests each.
// The time depends on the machine; the count of masks and the best answer do not.
public class SubsetTiming {
    public static void main(String[] args) {
        int n = 20, budget = 500;
        int[] minutes = new int[n];
        Random rnd = new Random(7);
        for (int i = 0; i < n; i++) minutes[i] = 5 + rnd.nextInt(60);
        long t0 = System.nanoTime();
        int bestCount = -1, bestMask = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            int cost = 0;
            for (int i = 0; i < n; i++) if ((mask & (1 << i)) != 0) cost += minutes[i];
            if (cost <= budget && Integer.bitCount(mask) > bestCount) {
                bestCount = Integer.bitCount(mask);
                bestMask = mask;
            }
        }
        long ms = (System.nanoTime() - t0) / 1_000_000;
        System.out.println((1 << n) + " masks, best " + bestCount + " halts (mask " + Integer.toBinaryString(bestMask) + ") in " + ms + " ms");
    }
}
