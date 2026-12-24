public class ProbeCount {
    // The template only ever sees the pattern F...F T...T. Simulate a predicate whose first true
    // index is `answer` and count the iterations of the loop.
    static int iterations(int n, int answer) {
        int lo = 0, hi = n, count = 0;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            count++;
            if (mid >= answer) hi = mid;
            else lo = mid + 1;
        }
        if (lo != answer) throw new AssertionError("wrong boundary for n = " + n);
        return count;
    }

    // floor(log2 n) + 1, the bound from the proof: 32 minus the leading zeros of n.
    static int bound(int n) {
        return 32 - Integer.numberOfLeadingZeros(n);
    }

    static int worst(int n) {
        int worst = 0;
        for (int answer = 0; answer <= n; answer++) worst = Math.max(worst, iterations(n, answer));
        return worst;
    }

    public static void main(String[] args) {
        int mismatches = 0;
        for (int n = 1; n <= 4096; n++) if (worst(n) != bound(n)) mismatches++;
        System.out.println("Every n from 1 to 4096, every boundary position: the worst case differs from floor(log2 n) + 1 for " + mismatches + " values of n");
        for (int n : new int[]{1, 2, 3, 4, 7, 8, 10_000, 100_000, 1_000_000}) {
            System.out.printf("n = %,d: worst case %d, floor(log2 n) + 1 = %d%n", n, worst(n), bound(n));
        }
        System.out.println("n = 2,000,000,000 (an answer range, not an array): floor(log2 n) + 1 = " + bound(2_000_000_000));
    }
}
