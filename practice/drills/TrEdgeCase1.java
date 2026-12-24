public class TrEdgeCase1 {
    // The best total of a non-empty run of consecutive days.
    static int bestRun(int[] gains) {
        int best = 0, cur = 0;
        for (int g : gains) {
            cur = Math.max(g, cur + g);
            best = Math.max(best, cur);
        }
        return best;
    }

    public static void main(String[] args) {
        System.out.println(bestRun(new int[]{2, -1, 3}));
        System.out.println(bestRun(new int[]{-4, -2, -7}));
    }
}
