// Wrong version w4 of P1039: The recursion on (i, j) without a table (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minScoreTriangulation(int[] values) {
        return best(values, 0, values.length - 1);
    }

    private int best(int[] v, int i, int j) {            // the least score for the vertices i..j
        if (j - i < 2) return 0;
        int least = Integer.MAX_VALUE;
        for (int k = i + 1; k < j; k++)
            least = Math.min(least, best(v, i, k) + v[i] * v[k] * v[j] + best(v, k, j));
        return least;
    }
}
