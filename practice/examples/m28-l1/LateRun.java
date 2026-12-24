import java.util.Arrays;
import java.util.Random;

/**
 * An OA task under the clock, with the decisions as comments (lesson 28.1).
 *
 * Rail Saathi's punctuality log holds one delay in minutes per day. A day is late when its
 * delay is over 15 minutes. Return the length of the longest run of consecutive days that
 * contains at most k late days. 1 <= n <= 2 * 10^5, 0 <= k <= n, delays 0..1440.
 *
 * Minutes 0-2, triage. n up to 2 * 10^5: O(n log n) or better. "Longest run of consecutive
 * days" with a rule that a longer run can only break: a variable sliding window (M6).
 * Plan in one line: window over days, invariant "at most k late days inside", O(n).
 */
public class LateRun {

    static boolean late(int delay) { return delay > 15; }

    // Minutes 3-5: the brute force first. It banks the small tests if time runs out,
    // and it is the oracle for checking anything faster. O(n^2).
    static int brute(int[] delay, int k) {
        int best = 0;
        for (int start = 0; start < delay.length; start++) {
            int lateDays = 0;
            for (int end = start; end < delay.length; end++) {
                if (late(delay[end])) lateDays++;
                if (lateDays > k) break;
                best = Math.max(best, end - start + 1);
            }
        }
        return best;
    }

    // Minutes 6-8: the first fast idea, "when a (k+1)-th late day arrives, start a new run
    // there". It matches the sample, so it feels done. Minute 9: the random check in main
    // finds an input where it is wrong, so it is abandoned.
    static int resetGreedy(int[] delay, int k) {
        int best = 0, run = 0, lateDays = 0;
        for (int d : delay) {
            if (late(d)) lateDays++;
            if (lateDays > k) { run = 0; lateDays = late(d) ? 1 : 0; }
            run++;
            if (lateDays <= k) best = Math.max(best, run);
        }
        return best;
    }

    // Minutes 10-14: the variable-window template from M6, written from memory.
    static int window(int[] delay, int k) {
        int best = 0, left = 0, lateDays = 0;
        for (int right = 0; right < delay.length; right++) {
            if (late(delay[right])) lateDays++;
            while (lateDays > k) {                 // shrink until the window is valid again
                if (late(delay[left])) lateDays--;
                left++;
            }
            // invariant: days left..right hold at most k late days, and no valid run ending
            // at right starts before left
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    public static void main(String[] args) {
        int[] sample = { 5, 9, 40, 0, 3, 22, 18, 7 };
        System.out.println("sample " + Arrays.toString(sample) + ", k = 1: brute " + brute(sample, 1)
                + ", reset greedy " + resetGreedy(sample, 1) + ", window " + window(sample, 1));

        // Minutes 9 and 15: the random check, smallest inputs first, against the oracle.
        Random rnd = new Random(28);
        System.out.println("reset greedy: " + firstDisagreement(rnd, 1));
        System.out.println("window: " + firstDisagreement(rnd, 2));

        // Minute 16: why not submit the brute force alone? Count its steps at the limit.
        long n = 200_000;
        System.out.println("at n = 200000 the brute force checks up to " + n * (n + 1) / 2
                + " runs; the window moves its two ends at most " + 2 * n + " times");
    }

    /** Tries small random inputs, shortest first; reports the first one where the version disagrees with brute. */
    static String firstDisagreement(Random rnd, int version) {
        int tried = 0;
        for (int len = 1; len <= 8; len++) {
            for (int t = 0; t < 200; t++) {
                int[] d = new int[len];
                for (int i = 0; i < len; i++) d[i] = rnd.nextBoolean() ? 30 : 0;
                int k = rnd.nextInt(len + 1);
                int want = brute(d, k);
                int got = version == 1 ? resetGreedy(d, k) : window(d, k);
                tried++;
                if (got != want) return "wrong on " + Arrays.toString(d) + ", k = " + k + ": brute " + want + ", got " + got + " (abandon it)";
            }
        }
        return "agrees with brute on all " + tried + " inputs";
    }
}
