import java.util.*;

public class NearbyFares {
    // Are there two bookings at most k apart in the list whose fares differ by at most t?
    // Invariant: before index i, window holds the fares of bookings i - k .. i - 1.
    static String nearbyPair(int[] fares, int k, int t) {
        TreeSet<Long> window = new TreeSet<>();
        for (int i = 0; i < fares.length; i++) {
            long x = fares[i];
            Long close = window.ceiling(x - t);                 // the smallest fare >= x - t
            if (close != null && close <= x + t) return "yes: booking " + i + " (" + x + ") and an earlier fare " + close;
            window.add(x);
            if (i >= k) window.remove((long) fares[i - k]);    // the window keeps the last k fares
        }
        return "no";
    }

    static String brute(int[] fares, int k, int t) {
        for (int j = 0; j < fares.length; j++)
            for (int i = Math.max(0, j - k); i < j; i++)
                if (Math.abs((long) fares[i] - fares[j]) <= t) return "yes";
        return "no";
    }

    public static void main(String[] args) {
        int[] fares = {450, 610, 300, 905, 640, 120, 455};
        System.out.println("k = 3, t = 40: " + nearbyPair(fares, 3, 40) + " | brute force: " + brute(fares, 3, 40));
        System.out.println("k = 2, t = 40: " + nearbyPair(fares, 2, 40) + " | brute force: " + brute(fares, 2, 40));
        System.out.println("k = 6, t = 5:  " + nearbyPair(fares, 6, 5) + " | brute force: " + brute(fares, 6, 5));

        Random rnd = new Random(220);
        int mismatches = 0;
        for (int trial = 0; trial < 2000; trial++) {
            int n = 1 + rnd.nextInt(12);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = rnd.nextInt(41) - 20;
            int k = 1 + rnd.nextInt(5), t = rnd.nextInt(4);
            if (!nearbyPair(a, k, t).startsWith(brute(a, k, t))) mismatches++;
        }
        System.out.println("2000 random cases against the brute force: " + mismatches + " mismatches");
    }
}
