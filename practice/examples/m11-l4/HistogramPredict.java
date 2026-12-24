// The "predict" task of lesson 11.4, checked the slow way: try every range of bars, take the
// lowest bar in the range as the height, and keep the largest area.
public class HistogramPredict {
    public static void main(String[] args) {
        int[] h = {3, 1, 3, 2, 2};
        int best = 0, bestL = 0, bestR = 0;
        for (int l = 0; l < h.length; l++) {
            int low = Integer.MAX_VALUE;
            for (int r = l; r < h.length; r++) {
                low = Math.min(low, h[r]);
                if (low * (r - l + 1) > best) { best = low * (r - l + 1); bestL = l; bestR = r; }
            }
        }
        System.out.println("largest rectangle " + best + " over bars " + bestL + ".." + bestR);
    }
}
