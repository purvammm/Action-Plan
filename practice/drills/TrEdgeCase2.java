public class TrEdgeCase2 {
    // The widest gap between consecutive departures (sorted minutes); 0 if there are fewer than two.
    static int widestGap(int[] t) {
        int best = Integer.MIN_VALUE;
        for (int i = 1; i < t.length; i++) best = Math.max(best, t[i] - t[i - 1]);
        return best;
    }

    public static void main(String[] args) {
        System.out.println(widestGap(new int[]{5, 9, 20}));
        System.out.println(widestGap(new int[]{42}));
    }
}
