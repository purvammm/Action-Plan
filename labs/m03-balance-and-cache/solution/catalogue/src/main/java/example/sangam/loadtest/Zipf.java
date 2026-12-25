package example.sangam.loadtest;

import java.util.Arrays;
import java.util.SplittableRandom;

/**
 * Restaurant ids with Zipf popularity (s = 1.0, lesson 3.4): restaurant 1 is the most read, restaurant 2 half as
 * often, and so on. Seeded, so every run asks for the same ids in the same order.
 */
public final class Zipf {
    private final double[] cdf;
    private final SplittableRandom random;

    public Zipf(int n, double s, long seed) {
        cdf = new double[n];
        double sum = 0;
        for (int k = 1; k <= n; k++) {
            sum += 1 / Math.pow(k, s);
            cdf[k - 1] = sum;
        }
        for (int k = 0; k < n; k++) cdf[k] /= sum;
        random = new SplittableRandom(seed);
    }

    /** The next id, between 1 and n. */
    public int next() {
        int i = Arrays.binarySearch(cdf, random.nextDouble());
        return Math.min(cdf.length, (i >= 0 ? i : -i - 1) + 1);
    }
}
