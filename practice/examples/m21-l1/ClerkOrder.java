import java.util.*;

// Lesson 21.1 · One ticket counter, six passengers whose requests take these many minutes. Each
// passenger waits for everyone served before them. Which order makes the total waiting smallest?
// The exchange argument: swapping a longer request that stands just before a shorter one saves
// exactly (longer - shorter) minutes, so an order with no such pair, shortest first, is best.
public class ClerkOrder {
    static long totalWait(int[] order) {
        long wait = 0, total = 0;
        for (int d : order) { total += wait; wait += d; }
        return total;
    }

    static long best = Long.MAX_VALUE;

    static void permute(int[] a, int k) {                 // every order, for checking
        if (k == a.length) { best = Math.min(best, totalWait(a)); return; }
        for (int i = k; i < a.length; i++) {
            int t = a[k]; a[k] = a[i]; a[i] = t;
            permute(a, k + 1);
            t = a[k]; a[k] = a[i]; a[i] = t;
        }
    }

    public static void main(String[] args) {
        int[] arrival = {8, 3, 12, 5, 2, 10};
        System.out.println("arrival order " + Arrays.toString(arrival) + ": total waiting " + totalWait(arrival) + " minutes");
        int[] swapped = arrival.clone();
        swapped[0] = 3; swapped[1] = 8;
        System.out.println("swap the adjacent pair (8, 3): total " + totalWait(swapped) + ", which saves 8 - 3 = " + (totalWait(arrival) - totalWait(swapped)));
        int[] sorted = arrival.clone();
        Arrays.sort(sorted);
        System.out.println("shortest first " + Arrays.toString(sorted) + ": total waiting " + totalWait(sorted) + " minutes");
        permute(arrival.clone(), 0);
        System.out.println("best of all 720 orders: " + best + " minutes");
    }
}
