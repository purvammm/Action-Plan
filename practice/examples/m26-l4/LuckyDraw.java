import java.util.Arrays;
import java.util.Random;

public class LuckyDraw {
    // One pass, O(1) memory: the i-th passenger (0-based) replaces the sample with chance 1/(i + 1).
    static int pickOne(int[] stream, Random rnd) {
        int sample = -1;
        for (int i = 0; i < stream.length; i++) {
            if (rnd.nextInt(i + 1) == 0) sample = stream[i];
        }
        return sample;
    }

    // k winners: keep the first k, then the i-th item takes a random slot with chance k/(i + 1).
    static int[] pickK(int[] stream, int k, Random rnd) {
        int[] winners = Arrays.copyOf(stream, k);
        for (int i = k; i < stream.length; i++) {
            int r = rnd.nextInt(i + 1);
            if (r < k) winners[r] = stream[i];
        }
        return winners;
    }

    // Weighted pick: prefix[i] = w[0] + ... + w[i]; r uniform in [0, total); answer = first i with prefix[i] > r.
    static int pickWeighted(long[] prefix, Random rnd) {
        long r = rnd.nextLong(prefix[prefix.length - 1]);      // uniform in [0, total)
        int lo = 0, hi = prefix.length - 1;                 // invariant: the answer is in [lo, hi]
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (prefix[mid] > r) hi = mid; else lo = mid + 1;
        }
        return lo;
    }

    public static void main(String[] args) {
        Random rnd = new Random(2026);                      // a fixed seed: the same output on every run
        int[] passengers = {101, 102, 103, 104, 105, 106};

        int[] wins = new int[passengers.length];
        for (int t = 0; t < 60_000; t++) wins[pickOne(passengers, rnd) - 101]++;
        System.out.println("one winner, 60000 draws:   " + Arrays.toString(wins));

        int[] seats = new int[passengers.length];
        for (int t = 0; t < 60_000; t++) for (int p : pickK(passengers, 2, rnd)) seats[p - 101]++;
        System.out.println("two winners, 60000 draws:  " + Arrays.toString(seats));

        long[] weights = {5, 1, 3, 1};                      // passengers in each coach of a rake
        long[] prefix = new long[weights.length];
        for (int i = 0; i < weights.length; i++) prefix[i] = weights[i] + (i > 0 ? prefix[i - 1] : 0);
        int[] picked = new int[weights.length];
        for (int t = 0; t < 100_000; t++) picked[pickWeighted(prefix, rnd)]++;
        System.out.println("coach checks, weights 5 1 3 1: " + Arrays.toString(picked));
    }
}
