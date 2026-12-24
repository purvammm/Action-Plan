// Wrong version w4 of P0072: The plain recursion on the last letters (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minDistance(String word1, String word2) {
        return dist(word1, word2, word1.length(), word2.length());
    }

    private int dist(String a, String b, int i, int j) {   // turn a[0..i) into b[0..j)
        if (i == 0) return j;
        if (j == 0) return i;
        if (a.charAt(i - 1) == b.charAt(j - 1)) return dist(a, b, i - 1, j - 1);
        return 1 + Math.min(dist(a, b, i - 1, j - 1), Math.min(dist(a, b, i - 1, j), dist(a, b, i, j - 1)));
    }
}
