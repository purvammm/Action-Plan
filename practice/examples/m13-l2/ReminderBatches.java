import java.util.*;

// Lesson 13.2 · Rail Saathi sends journey reminders in batches. Each passenger accepts a reminder at
// any minute of a closed window [from, to]. Choose the fewest send minutes so that every window
// contains at least one of them: the "fewest points that stab every interval" shape (LeetCode 452).
public class ReminderBatches {
    public static void main(String[] args) {
        int[][] windows = {{1, 4}, {2, 6}, {5, 8}, {7, 9}, {3, 5}, {9, 12}};
        int[][] byEnd = windows.clone();
        Arrays.sort(byEnd, Comparator.comparingInt(w -> w[1]));   // Integer.compare inside: no overflow
        List<Integer> sends = new ArrayList<>();
        List<int[]> openers = new ArrayList<>();                   // the windows that forced a new send
        long last = Long.MIN_VALUE;                                // no send yet: below every minute
        // Invariant: every window seen so far contains a send, and last is the latest send. Sending
        // at the earliest uncovered deadline covers the most windows still to come.
        for (int[] w : byEnd) {
            if (w[0] > last) {                     // closed: a window that starts at minute last is covered
                last = w[1];
                sends.add(w[1]);
                openers.add(w);
            }
        }
        boolean disjoint = true;
        for (int i = 1; i < openers.size(); i++) if (openers.get(i)[0] <= openers.get(i - 1)[1]) disjoint = false;
        System.out.println("windows: " + Arrays.deepToString(windows));
        System.out.println("send at minutes " + sends + ": " + sends.size() + " batches");
        System.out.println("windows that forced a send: " + Arrays.deepToString(openers.toArray(new int[0][]))
                + (disjoint ? ", pairwise disjoint, so every plan needs " + openers.size() : ", not disjoint"));
    }
}
